"use strict";

// ---------------------------------------------------------------------------------------------------------------------
// == File  /includes/page-form-builder/_out/bfb-builder.js == Time point: 2025-09-06 14:08
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Dispatch a DOM event safely.
 *
 * @param {string} name
 * @param {Object} detail
 */
function wpbc_bfb__dispatch_event_safe(name, detail) {
  try {
    if (typeof window.CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent(name, {
        detail: detail || {}
      }));
      return;
    }
  } catch (_e) {}
  try {
    const ev = document.createEvent('CustomEvent');
    ev.initCustomEvent(name, true, true, detail || {});
    document.dispatchEvent(ev);
  } catch (_e2) {}
}

/**
 * Quick, copy-paste console snippets you can use on the Builder page to exercise every refresh path.

	Simple - Full rebuild + reinit (DEFAULTS). Use this when markup/renderers change.
	wpbc_bfb.refresh_canvas();


	Get the builder
	// Always do this first:
	wpbc_bfb_api.ready.then(b => { window.__B = b; console.log('BFB ready', b); });


	Now you can call __B.refresh_canvas(...) directly.

	Hard refresh (default)
	// Full rebuild + reinit (DEFAULTS). Use this when markup/renderers change.
	__B.refresh_canvas();
	// Same, but explicit:
	__B.refresh_canvas({ hard:true, rebuild:true, reinit:true, source:'console' });

	Hard refresh WITHOUT rebuild
	// Re-render all fields in place, then hydrate packs. Faster when structure didn’t change.
	__B.refresh_canvas({ hard:true, rebuild:false, source:'console' });

	Hard refresh but skip field reinit
	// If you know packs don’t need on_field_drop re-wiring:
	__B.refresh_canvas({ hard:true, rebuild:true, reinit:false, source:'console' });

	Soft refresh (only selected field)
	// 1) Select a field (first found) so soft refresh has a target:
	__B.select_field(document.querySelector('.wpbc_bfb__field'), { scrollIntoView:false });

	// 2) Re-render just that field:
	__B.refresh_canvas({ hard:false, source:'console' });

	Restore behavior toggles
	// Don’t restore selection/scroll after refresh:
	__B.refresh_canvas({ restore_selection:false, restore_scroll:false, source:'console' });

	Avoid inspector ↔ canvas “echo”
	// Use when calling from Inspector-like code to prevent ping-pong:
	__B.refresh_canvas({ hard:true, rebuild:true, reinit:true, silent_inspector:true, source:'console' });

	Preview mode guard (just to verify behavior)
	// Turn preview OFF and try a refresh (no re-rendering will happen):
	__B.set_preview_mode(false, { rebuild:false });
	__B.refresh_canvas({ hard:true, source:'console' });

	// Turn preview ON again and rebuild:
	__B.set_preview_mode(true, { rebuild:true, reinit:true, source:'console' });

	Watch events (before/after)
	wpbc_bfb_api.ready.then(b => {
	  const EV = (window.WPBC_BFB_Core && WPBC_BFB_Core.WPBC_BFB_Events) || {};
	  b.bus.on(EV.CANVAS_REFRESH || 'wpbc:bfb:canvas-refresh',   p => console.log('BEFORE', p));
	  b.bus.on(EV.CANVAS_REFRESHED || 'wpbc:bfb:canvas-refreshed', p => console.log('AFTER ', p));
	});

	Sanity checks while testing
	// Is a refresh already in progress? (reentrancy guard)
	__B.__refreshing_canvas

	// See what’s currently selected (for soft refresh):
	__B.get_selected_field?.()

	// Manually select by data-id (to test selection restore):
	const id = document.querySelector('.wpbc_bfb__field')?.dataset?.id;
	__B.select_by_data_id?.(id, { silent:true });
 *
 */
(function (w) {
  'use strict';

  const {
    WPBC_BFB_Sanitize,
    WPBC_BFB_IdService,
    WPBC_BFB_LayoutService,
    WPBC_BFB_UsageLimitService,
    WPBC_BFB_Events,
    WPBC_BFB_EventBus,
    WPBC_BFB_SortableManager,
    // WPBC_BFB_DOM,
    WPBC_Form_Builder_Helper,
    WPBC_BFB_Field_Renderer_Registry
  } = w.WPBC_BFB_Core;

  // NOTE: UI is now under WPBC_BFB_Core.UI.
  const {
    WPBC_BFB_Module,
    WPBC_BFB_Overlay,
    // WPBC_BFB_Layout_Chips,
    WPBC_BFB_Selection_Controller,
    WPBC_BFB_Inspector_Bridge,
    WPBC_BFB_Keyboard_Controller,
    WPBC_BFB_Resize_Controller,
    WPBC_BFB_Pages_Sections,
    WPBC_BFB_Structure_IO,
    WPBC_BFB_Min_Width_Guard
  } = w.WPBC_BFB_Core.UI;
  function wpbc_bfb__post_ajax_promise(url, data) {
    return new Promise(function (resolve) {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
          return;
        }
        resolve({
          status: xhr.status,
          text: xhr.responseText
        });
      };
      const pairs = [];
      for (const k in data) {
        if (!Object.prototype.hasOwnProperty.call(data, k)) {
          continue;
        }
        pairs.push(encodeURIComponent(k) + '=' + encodeURIComponent(data[k]));
      }
      xhr.send(pairs.join('&'));
    });
  }
  class WPBC_Form_Builder {
    /**
     * Constructor for Booking Form Builder class.
     * Initializes UI elements, SortableJS, and event listeners.
     */
    constructor(opts = {}) {
      // Allow DI/overrides via opts while keeping defaults.
      // Back-compat: accept either a single UL via opts.palette_ul or an array via opts.palette_uls.
      const providedPalettes = Array.isArray(opts.palette_uls) ? opts.palette_uls : opts.palette_ul ? [opts.palette_ul] : [];
      this.palette_uls = providedPalettes.length ? providedPalettes : Array.from(document.querySelectorAll('.wpbc_bfb__panel_field_types__ul'));
      this.pages_container = opts.pages_container || document.getElementById('wpbc_bfb__pages_container');
      if (!this.pages_container) {
        throw new Error('WPBC: pages container not found.');
      }
      this.page_counter = 0;
      this.section_counter = 0;
      this.max_nested_value = Number.isFinite(+opts.max_nested_value) ? +opts.max_nested_value : 5;
      this.preview_mode = opts.preview_mode !== undefined ? !!opts.preview_mode : true;
      this.col_gap_percent = Number.isFinite(+opts.col_gap_percent) ? +opts.col_gap_percent : 3; // % gap between columns for layout math.
      this._uid_counter = 0;

      // Service instances.
      this.id = new WPBC_BFB_IdService(this.pages_container);
      this.layout = new WPBC_BFB_LayoutService({
        col_gap_percent: this.col_gap_percent
      });
      this.usage = new WPBC_BFB_UsageLimitService(this.pages_container, this.palette_uls);
      this.bus = new WPBC_BFB_EventBus(this.pages_container);
      this._handlers = [];
      this.sortable = new WPBC_BFB_SortableManager(this);
      this._modules = []; /** @type {Array<WPBC_BFB_Module>} */

      // Register modules.
      this.use_module(WPBC_BFB_Selection_Controller);
      this.use_module(WPBC_BFB_Inspector_Bridge);
      this.use_module(WPBC_BFB_Resize_Controller);
      this.use_module(WPBC_BFB_Pages_Sections);
      this.use_module(WPBC_BFB_Structure_IO);
      this.use_module(WPBC_BFB_Keyboard_Controller);
      this.use_module(WPBC_BFB_Min_Width_Guard);
      this._init();
      this._bind_events();
    }

    /**
     * Emit a namespaced builder event via the EventBus.
     *
     * @param {string} type - Event type (use WPBC_BFB_Events when possible).
     * @param {Object} [detail={}] - Payload object.
     * @returns {void}
     */
    _emit_const(type, detail = {}) {
      this.bus.emit(type, detail);
    }

    /**
     * Find a neighbor element that can be selected after removing a node.
     *
     * @param {HTMLElement} el - The element that is being removed.
     * @returns {HTMLElement|null} Neighbor or null.
     */
    _find_neighbor_selectable(el) {
      if (!el || !el.parentElement) {
        return null;
      }
      const all = Array.from(el.parentElement.children).filter(n => n.classList?.contains('wpbc_bfb__field') || n.classList?.contains('wpbc_bfb__section'));
      const i = all.indexOf(el);
      if (i > 0) {
        return all[i - 1];
      }
      if (i >= 0 && i + 1 < all.length) {
        return all[i + 1];
      }

      // Fallback: any other selectable on the current page, but NEVER inside `el` itself.
      const page = el.closest('.wpbc_bfb__panel--preview');
      if (page) {
        // Prefer sections/fields that are siblings elsewhere on the page.
        const candidate = page.querySelector('.wpbc_bfb__section, .wpbc_bfb__field');
        if (candidate && !el.contains(candidate)) {
          return candidate;
        }
      }
      return null;
    }

    /**
     * Initialize SortableJS on the field palette and load initial form structure.
     *
     * @returns {void}
     */
    _init() {
      if (typeof Sortable === 'undefined') {
        console.error('SortableJS is not loaded (drag & drop disabled).');
      }

      // === Init Sortable on the Field Palette. ===
      if (!this.palette_uls.length) {
        console.warn('WPBC: No field palettes found (.wpbc_bfb__panel_field_types__ul).');
      } else if (typeof Sortable === 'undefined') {
        console.warn('WPBC: SortableJS not loaded (palette drag disabled).');
      } else {
        this.palette_uls.forEach(ul => this.sortable.ensure(ul, 'palette'));
      }
      const waitForRenderers = () => new Promise(resolve => {
        const hasRegistry = !!(w.WPBC_BFB_Core && w.WPBC_BFB_Core.WPBC_BFB_Field_Renderer_Registry && typeof w.WPBC_BFB_Core.WPBC_BFB_Field_Renderer_Registry.get === 'function');
        if (hasRegistry) {
          return resolve();
        }
        const started = Date.now();
        const i = setInterval(() => {
          const ok = !!(w.WPBC_BFB_Core && w.WPBC_BFB_Core.WPBC_BFB_Field_Renderer_Registry && typeof w.WPBC_BFB_Core.WPBC_BFB_Field_Renderer_Registry.get === 'function');
          const timedOut = Date.now() - started > 3000;
          if (ok || timedOut) {
            clearInterval(i);
            if (!ok) {
              console.warn('WPBC: Field renderers not found, using fallback preview.');
            }
            resolve();
          }
        }, 50);
      });

      // 1. Auto  Load form  defined in wpbc_bfb_output_ajax_boot_config() -> 2. Load example  wpbc_bfb__form_structure__get_example() -> 3. Blank  page.
      const startLoad = async () => {
        await waitForRenderers();
        await new Promise(r => setTimeout(r, 0)); // next macrotask.

        // 1) Try to auto-load "standard" from DB (published) via AJAX.
        const loaded = await this._auto_load_initial_form_from_ajax();

        // Auto-open Apply Template modal from URL (if requested).
        await this._auto_open_apply_template_modal_from_url();
        if (loaded) {
          return;
        }

        // 2) Fallback behavior if AJAX did not load anything.
        const cfg = window.WPBC_BFB_Ajax || {};
        const fallback_mode = String(cfg.initial_load_fallback || 'example').toLowerCase();
        if (fallback_mode === 'blank') {
          this.add_page();

          // Auto-open Apply Template modal from URL (if requested).
          await this._auto_open_apply_template_modal_from_url();
          return;
        }

        // default fallback: example structure.
        const example_structure = typeof window.wpbc_bfb__form_structure__get_example === 'function' ? window.wpbc_bfb__form_structure__get_example() : null;
        if (Array.isArray(example_structure)) {
          this.load_saved_structure(example_structure);
        } else {
          this.add_page();
        }

        // Auto-open Apply Template modal from URL (if requested).
        await this._auto_open_apply_template_modal_from_url();
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startLoad);
      } else {
        startLoad();
      }
      this._start_usage_observer();
      this._start_pages_numbering_observer();

      // this.add_page(); return;  // Standard initializing one page.
    }
    _getRenderer(type) {
      // return w.WPBC_BFB_Core?.WPBC_BFB_Field_Renderer_Registry?.get?.( type );
      return WPBC_BFB_Field_Renderer_Registry?.get?.(type);
    }

    /**
     * Observe DOM mutations that may change usage counts and refresh palette state.
     *
     * @returns {void}
     */
    _start_usage_observer() {
      if (this._usage_observer) {
        return;
      }
      const refresh = WPBC_Form_Builder_Helper.debounce(() => {
        try {
          this.usage.update_palette_ui();
          document.querySelectorAll('.wpbc_bfb__panel_field_types__ul').forEach(ul => {
            try {
              this._usage_observer.observe(ul, {
                childList: true,
                subtree: true
              });
            } catch (e) {
              _wpbc?.dev?.error('_start_usage_observer', e);
            }
          });
        } catch (e) {
          console.warn('Usage UI update failed.', e);
        }
      }, 100);
      const config = {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-usage_key']
      };
      this._usage_observer = new MutationObserver(refresh);
      this._usage_observer.observe(this.pages_container, config);

      // Observe all known palettes; also do a broad query on each refresh so late-added palettes are handled.
      (this.palette_uls || []).forEach(ul => {
        try {
          this._usage_observer.observe(ul, {
            childList: true,
            subtree: true
          });
        } catch (e) {
          _wpbc?.dev?.error('_start_usage_observer', e);
        }
      });

      // Initial sync.
      refresh();
    }

    /**
     * Add dragging visual feedback on all columns.
     *
     * @returns {void}
     */
    _add_dragging_class() {
      this.pages_container.querySelectorAll('.wpbc_bfb__column').forEach(col => col.classList.add('wpbc_bfb__dragging'));
    }

    /**
     * Remove dragging visual feedback on all columns.
     *
     * @returns {void}
     */
    _remove_dragging_class() {
      this.pages_container.querySelectorAll('.wpbc_bfb__column').forEach(col => col.classList.remove('wpbc_bfb__dragging'));
    }

    /**
     * Bind event handlers for save, add-page, and preview toggle buttons.
     *
     * @returns {void}
     */
    _bind_events() {
      // Save button click.
      // const save_btn = document.getElementById( 'wpbc_bfb__save_btn' );
      // if ( save_btn ) {
      // 	if ( ! save_btn.hasAttribute( 'type' ) ) {
      // 		save_btn.setAttribute( 'type', 'button' );
      // 	}
      // 	this._on( save_btn, 'click', ( e ) => {
      // 		e.preventDefault();
      // 		const structure = this.get_structure();
      // 		console.log( JSON.stringify( structure, null, 2 ) ); // Developer aid.
      // 		this._emit_const( WPBC_BFB_Events.STRUCTURE_CHANGE, { structure } );
      // 		this.load_saved_structure( structure, { deferIfTyping: false } );
      // 	} );
      // }

      // Keyboard handling moved to WPBC_BFB_Keyboard_Controller.

      // Add page button click.
      const add_page_btn = document.getElementById('wpbc_bfb__add_page_btn');
      if (add_page_btn) {
        this._on(add_page_btn, 'click', e => {
          e.preventDefault();
          this.add_page();
          this._announce?.('Page added.');
        });
      }

      // Prevent accidental drag while editing inputs.
      this._on(this.pages_container, 'focusin', e => {
        const f = e.target.closest('.wpbc_bfb__field');
        if (f) {
          f.setAttribute('data-draggable', 'false');
        }
      });
      this._on(this.pages_container, 'focusout', e => {
        const f = e.target.closest('.wpbc_bfb__field');
        if (f) {
          f.removeAttribute('data-draggable');
        }
      });
    }

    /**
     * Re-run field initializers for every field in the canvas.
     * Many renderers (e.g., Calendar) wire themselves inside on_field_drop().
     *
     * @param {"drop"|"load"|"preview"|"save"} context
     */
    _reinit_all_fields(context = 'preview') {
      this.pages_container.querySelectorAll('.wpbc_bfb__panel--preview .wpbc_bfb__field').forEach(field_el => this.trigger_field_drop_callback(field_el, context));
    }

    /**
     * Return only the column elements (skip resizers).
     *
     * @param {HTMLElement} row_el - Row element.
     * @returns {HTMLElement[]} Column elements.
     */
    _get_row_cols(row_el) {
      return Array.from(row_el.querySelectorAll(':scope > .wpbc_bfb__column'));
    }

    // -- Page Numbers Care --

    /**
     * Get page panels in DOM order (direct children of pages_container).
     *
     * @returns {HTMLElement[]}
     */
    _get_pages_in_dom_order() {
      if (!this.pages_container) {
        return [];
      }
      return Array.from(this.pages_container.querySelectorAll(':scope > .wpbc_bfb__panel--preview'));
    }

    /**
     * Get the page number heading element inside a page panel.
     *
     * @param {HTMLElement} page_el
     * @returns {HTMLElement|null}
     */
    _get_page_number_heading_el(page_el) {
      if (!page_el || !page_el.querySelector) {
        return null;
      }
      // In markup this is: <h3 class="wpbc_bfb__page_number">Page 1 <button>...</button></h3>
      return page_el.querySelector('.wpbc_bfb__page_number');
    }

    /**
     * Update only TEXT inside <h3 class="wpbc_bfb__page_number">, preserving the delete button.
     *
     * @param {HTMLElement} heading_el
     * @param {number} page_number
     * @returns {void}
     */
    _set_page_number_heading_text(heading_el, page_number) {
      if (!heading_el) {
        return;
      }

      // Collect current visible text from TEXT nodes only (ignore button text).
      const text_nodes = Array.from(heading_el.childNodes || []).filter(n => n && n.nodeType === 3);
      let raw = '';
      for (let i = 0; i < text_nodes.length; i++) {
        raw += String(text_nodes[i].nodeValue || '');
      }
      raw = raw.replace(/\s+/g, ' ').trim(); // "Page 1"

      const n = String(page_number);

      // Preserve prefix/translation, just replace the last number group.
      let next = '';
      if (raw && /\d+/.test(raw)) {
        next = raw.replace(/(\d+)(?!.*\d)/, n);
      } else if (raw) {
        next = raw + ' ' + n;
      } else {
        next = 'Page ' + n;
      }

      // Apply into the first text node; clear any extra text nodes.
      if (text_nodes.length > 0) {
        text_nodes[0].nodeValue = next + ' ';
        for (let k = 1; k < text_nodes.length; k++) {
          text_nodes[k].nodeValue = '';
        }
      } else {
        // No text node exists (rare) -> insert before first child (keeps button).
        heading_el.insertBefore(document.createTextNode(next + ' '), heading_el.firstChild);
      }
    }

    /**
     * Renumber all pages in the canvas by DOM order.
     * - Updates data-page_number (display order)
     * - Updates data-page        (legacy/page number for compatibility)
     * - Updates heading text "Page X" while keeping delete button
     * - Syncs this.page_counter so next added page is correct
     *
     * @param {Object} [opts={}]
     * @param {string} [opts.source='system']
     * @returns {void}
     */
    renumber_pages_in_canvas(opts = {}) {
      const source = String(opts.source || 'system');
      const pages = this._get_pages_in_dom_order();
      for (let i = 0; i < pages.length; i++) {
        const page_el = pages[i];
        const page_number = i + 1;

        // Keep BOTH attributes consistent (some code may still read data-page).
        page_el.setAttribute('data-page_number', String(page_number));
        page_el.setAttribute('data-page', String(page_number));
        const heading_el = this._get_page_number_heading_el(page_el);
        if (heading_el) {
          this._set_page_number_heading_text(heading_el, page_number);
        }
      }

      // IMPORTANT:
      // Keep the counter aligned with the current amount of pages,
      // so add_page() creates the next correct number.
      this.page_counter = pages.length;

      // Optional: notify other UI (tabs, etc.).
      try {
        const ev = window.WPBC_BFB_Core?.WPBC_BFB_Events?.PAGES_RENUMBERED || 'wpbc:bfb:pages-renumbered';
        this.bus?.emit?.(ev, {
          source: source,
          pages: pages.length
        });
      } catch (_e) {}
    }

    /**
     * Start observer that renumbers pages after add/delete/reorder/load.
     * Observes only direct children changes to avoid firing on every field change.
     *
     * @returns {void}
     */
    _start_pages_numbering_observer() {
      if (this._pages_numbering_observer || !this.pages_container) {
        return;
      }
      const do_renumber = WPBC_Form_Builder_Helper.debounce(() => {
        this.renumber_pages_in_canvas({
          source: 'observer'
        });
      }, 50);
      this._pages_numbering_observer = new MutationObserver(mutations => {
        let touched_pages = false;
        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (!m || m.type !== 'childList') {
            continue;
          }
          const nodes = [].concat(Array.from(m.addedNodes || [])).concat(Array.from(m.removedNodes || []));
          for (let k = 0; k < nodes.length; k++) {
            const n = nodes[k];
            if (n && n.nodeType === 1 && n.classList && n.classList.contains('wpbc_bfb__panel--preview')) {
              touched_pages = true;
              break;
            }
          }
          if (touched_pages) {
            break;
          }
        }
        if (touched_pages) {
          do_renumber();
        }
      });

      // IMPORTANT: childList only (no subtree), so fields dragging won’t trigger this.
      this._pages_numbering_observer.observe(this.pages_container, {
        childList: true
      });

      // Initial pass.
      do_renumber();
    }

    // -- Resizer --

    /**
     * Bind the resize mousedown handler with a balanced assert.
     * - If handler is missing: log a clear error and gracefully skip,
     *   then attempt a one-tick retry (covers late module init).
     * - Optional hard-fail in dev if window.WPBC_DEV_STRICT === true.
     *
     * @private
     * @param {HTMLElement} resizer
     * @returns {boolean} true if bound immediately, false otherwise
     */
    _bind_resizer(resizer) {
      const handler = this.init_resize_handler;
      if (typeof handler === 'function') {
        resizer.addEventListener('mousedown', handler);
        return true;
      }
      const msg = 'WPBC: init_resize_handler missing. Check that WPBC_BFB_Resize_Controller is loaded/initialized before the builder.';

      // Loud but non-fatal by default.
      console.error(msg);

      // Optional strict dev mode: throw to surface load-order problems early
      if (window.WPBC_DEV_STRICT === true) {
        setTimeout(() => {
          throw new Error(msg);
        }, 0);
      }

      // One deferred retry in case the resize controller attaches slightly later
      setTimeout(() => {
        const late = this.init_resize_handler;
        if (typeof late === 'function' && resizer.isConnected) {
          resizer.addEventListener('mousedown', late);
        }
      }, 0);
      return false;
    }

    /**
     * Factory for a column resizer element with binding handled.
     *
     * @private
     * @returns {HTMLDivElement}
     */
    _create_resizer() {
      const resizer = WPBC_Form_Builder_Helper.create_element('div', 'wpbc_bfb__column-resizer');
      this._bind_resizer(resizer);
      return resizer;
    }

    /**
     * Remove any existing resizers inside a row and rebuild them between columns.
     *
     * @private
     * @param {HTMLElement} row_el - The section row (.wpbc_bfb__row)
     * @returns {void}
     */
    _rebuild_resizers_for_row(row_el) {
      if (!row_el) return;

      // Remove all existing resizers
      row_el.querySelectorAll(':scope > .wpbc_bfb__column-resizer').forEach(r => r.remove());

      // Reinsert resizers between current columns
      const cols = this._get_row_cols(row_el);
      for (let i = 0; i < cols.length - 1; i++) {
        const resizer = this._create_resizer();
        cols[i].insertAdjacentElement('afterend', resizer);
      }
    }

    // -- End Resizer --

    /**
     * Set field's INTERNAL id (data-id). Does not rebind inspector.
     *
     * @param {HTMLElement} field_el - Target field element.
     * @param {string} newIdRaw - New desired internal id.
     * @returns {string} Applied id.
     */
    _set_field_id(field_el, newIdRaw) {
      const unique = this.id.set_field_id(field_el, newIdRaw, /*renderPreview*/false);
      if (this.preview_mode) {
        this.render_preview(field_el);
      }
      return unique;
    }

    /**
     * Set field's REQUIRED HTML name (data-name).
     *
     * @param {HTMLElement} field_el - Target field element.
     * @param {string} newNameRaw - Desired HTML name.
     * @returns {string} Applied unique name.
     */
    _set_field_name(field_el, newNameRaw) {
      const unique = this.id.set_field_name(field_el, newNameRaw, /*renderPreview*/false);
      if (this.preview_mode) {
        this.render_preview(field_el);
      }
      return unique;
    }

    /**
     * Set field's OPTIONAL HTML id (data-html_id). Empty removes it. Ensures sanitization and uniqueness among
     * other fields that declared HTML ids.
     *
     * @param {HTMLElement} field_el - Target field element.
     * @param {string} newHtmlIdRaw - Desired HTML id (optional).
     * @returns {string} Applied html_id or empty string.
     */
    _set_field_html_id(field_el, newHtmlIdRaw) {
      const applied = this.id.set_field_html_id(field_el, newHtmlIdRaw, /*renderPreview*/false);
      if (this.preview_mode) {
        this.render_preview(field_el);
      }
      return applied;
    }

    // == Accessibility ==

    /**
     * Lightweight ARIA-live announcer for accessibility/status messages.
     * Kept local to the builder so callers can safely use it.
     * @param {string} msg
     */
    _announce(msg) {
      try {
        let live = document.getElementById('wpbc_bfb__aria_live');
        if (!live) {
          live = document.createElement('div');
          live.id = 'wpbc_bfb__aria_live';
          live.setAttribute('aria-live', 'polite');
          live.setAttribute('aria-atomic', 'true');
          live.style.position = 'absolute';
          live.style.left = '-9999px';
          live.style.top = 'auto';
          document.body.appendChild(live);
        }
        live.textContent = '';
        setTimeout(() => {
          live.textContent = String(msg || '');
        }, 10);
      } catch (e) {
        // no-op: non-fatal UX helper.
      }
    }

    /**
     * Central place to register DOM listeners for later teardown.
     *
     * @private
     * @param {EventTarget} target - Target to bind on.
     * @param {string} type - Event type.
     * @param {EventListener} handler - Handler function.
     * @param {boolean|AddEventListenerOptions} [opts=false] - Listener options.
     * @returns {void}
     */
    _on(target, type, handler, opts = false) {
      if (!this._handlers) {
        this._handlers = [];
      }
      target.addEventListener(type, handler, opts);
      this._handlers.push({
        target,
        type,
        handler,
        opts
      });
    }

    // -- Check Usage Limits Helpers --

    /**
     * Return the usage key for a field node (palette uses data-usage_key; fallback to type).
     *
     * @param field_el
     * @returns {string|*}
     * @private
     */
    _get_usage_key(field_el) {
      return field_el?.dataset?.usage_key || field_el?.dataset?.type || 'field';
    }

    /**
     * Count how many of a given key are already present in the canvas.
     *
     * @param key
     * @returns {*|number}
     * @private
     */
    _count_used_in_canvas(key) {
      if (!this.pages_container) {
        return 0;
      }
      const esc = window.WPBC_BFB_Core?.WPBC_BFB_Sanitize?.esc_attr_value_for_selector?.(key) || key.replace(/"/g, '\\"');
      // match by usage_key first, then by type as a fallback (older fields).
      return this.pages_container.querySelectorAll(`.wpbc_bfb__field[data-usage_key="${esc}"], .wpbc_bfb__field[data-type="${esc}"]`).length;
    }

    /**
     * Read the numeric limit for a usage key from any palette item; Infinity if not specified.
     *
     * @param key
     * @returns {number}
     * @private
     */
    _get_palette_limit_for_key(key) {
      // prefer scanning builder-known palettes (supports multiple palettes).
      const candidates = (this.palette_uls || []).map(ul => ul.querySelector(`[data-id="${key}"], [data-usage_key="${key}"]`)).filter(Boolean);
      const pel = candidates[0] || document.querySelector(`.wpbc_bfb__panel_field_types__ul [data-id="${key}"], .wpbc_bfb__panel_field_types__ul [data-usage_key="${key}"]`);
      const n = Number(pel?.dataset?.usagenumber);
      return Number.isFinite(n) ? n : Infinity;
    }

    /**
     * Tally how many of each usage key exist inside a subtree (fields only).
     *
     * @param root_el
     * @returns {{}}
     * @private
     */
    _tally_usage_in_subtree(root_el) {
      const tally = {};
      if (!root_el) {
        return tally;
      }
      root_el.querySelectorAll('.wpbc_bfb__field').forEach(f => {
        const k = this._get_usage_key(f);
        tally[k] = (tally[k] || 0) + 1;
      });
      return tally;
    }

    /**
     * Preflight usage for a not-yet-inserted clone.
     * strategy:
     *   - 'block' (default) -> return offenders if any limit would be exceeded
     *   - 'strip'           -> mutate clone to remove over-limit fields and proceed
     *
     * @param clone
     * @param strategy
     * @returns {{ok:true}|{ok:false, offenders:Array<{key:string, limit:number, used:number, add:number}>}}
     * @private
     */
    _preflight_usage_for_clone(clone, strategy = 'block') {
      const offenders = [];
      const tally = this._tally_usage_in_subtree(clone);
      Object.entries(tally).forEach(([key, addCount]) => {
        const limit = this._get_palette_limit_for_key(key);
        if (!Number.isFinite(limit)) return; // no limit declared -> ignore

        const used = this._count_used_in_canvas(key);
        const remaining = limit - used;
        if (remaining >= addCount) return; // safe

        if (strategy === 'strip') {
          // Keep only the remaining capacity; remove extras from the clone
          const nodes = Array.from(clone.querySelectorAll(`.wpbc_bfb__field[data-usage_key="${key}"], .wpbc_bfb__field[data-type="${key}"]`));
          const toRemove = nodes.slice(Math.max(0, remaining));
          toRemove.forEach(n => n.remove());
        } else {
          offenders.push({
            key,
            limit,
            used,
            add: addCount
          });
        }
      });
      if (strategy === 'strip') {
        // After stripping, re-check; if still over (e.g. remaining < 0 for multiple keys), treat as offenders.
        const re = this._tally_usage_in_subtree(clone);
        const stillBad = Object.entries(re).some(([key, add]) => {
          const limit = this._get_palette_limit_for_key(key);
          return Number.isFinite(limit) && this._count_used_in_canvas(key) + add > limit;
        });
        return stillBad ? {
          ok: false,
          offenders
        } : {
          ok: true
        };
      }
      return offenders.length ? {
        ok: false,
        offenders
      } : {
        ok: true
      };
    }

    // == Ajax =====================================================================================================

    // == Auto Load Form on Start ==
    /**
     * Auto-load current form config from DB/legacy via admin-ajax.
     *
     * - If BFB structure exists -> loads it.
     * - If legacy engine returns empty structure -> treats as loaded and creates a blank page.
     * - Returns true if AJAX succeeded (even if structure is empty), false otherwise.
     *
     * @returns {Promise<boolean>}
     */
    async _auto_load_initial_form_from_ajax() {
      // Initial Parameters for form loading on page refresh / load.                                              // info: INIT_FORM_LOAD.
      const cfg = window.WPBC_BFB_Ajax || {};
      if (!cfg.url || !cfg.nonce_load) {
        return false;
      }
      const payload = {
        action: cfg.load_action || 'WPBC_AJX_BFB_LOAD_FORM_CONFIG',
        nonce: cfg.nonce_load || '',
        form_name: cfg.form_name || 'standard'
      };
      const r = await wpbc_bfb__post_ajax_promise(cfg.url, payload);
      if (r.status !== 200) {
        return false;
      }
      let resp = null;
      try {
        resp = JSON.parse(r.text);
      } catch (_e) {
        return false;
      }
      if (!resp || !resp.success || !resp.data) {
        return false;
      }
      const data = resp.data || {};
      const engine = String(data.engine || '').toLowerCase();

      // Apply Advanced Mode texts (always useful for legacy).
      if (typeof data.advanced_form !== 'undefined' || typeof data.content_form !== 'undefined') {
        const af = String(data.advanced_form || '');
        const cf = String(data.content_form || '');
        const ta_form = document.getElementById('wpbc_bfb__advanced_form_editor');
        const ta_content = document.getElementById('wpbc_bfb__content_form_editor');
        if (ta_form) {
          ta_form.value = af;
        }
        if (ta_content) {
          ta_content.value = cf;
        }

        // ONLY supported: settings.bfb_options.advanced_mode_source (fallback to cfg.save_source or 'builder').
        let adv_mode_src = '';
        if (typeof data.settings !== 'undefined') {
          try {
            const s = typeof data.settings === 'string' ? JSON.parse(data.settings) : data.settings;
            adv_mode_src = s && s.bfb_options && s.bfb_options.advanced_mode_source ? String(s.bfb_options.advanced_mode_source) : '';
          } catch (_e) {}
        }
        if (!adv_mode_src) {
          adv_mode_src = window.WPBC_BFB_Ajax && window.WPBC_BFB_Ajax.save_source ? String(window.WPBC_BFB_Ajax.save_source) : 'builder';
        }
        wpbc_bfb__dispatch_event_safe('wpbc:bfb:advanced_text:apply', {
          advanced_form: af,
          content_form: cf,
          advanced_mode_source: adv_mode_src
        });
      }

      // Apply local form settings to UI (if provided).
      if (data.settings) {
        wpbc_bfb__dispatch_event_safe('wpbc:bfb:form_settings:apply', {
          settings: data.settings,
          form_name: cfg.form_name || 'standard'
        });
      }
      wpbc_bfb__dispatch_event_safe('wpbc:bfb:form:ajax_loaded', {
        loaded_data: data,
        form_name: cfg.form_name || 'standard'
      });

      // Structure may be [] for legacy engines.
      const structure = Array.isArray(data.structure) ? data.structure : [];
      if (structure.length > 0) {
        this.load_saved_structure(structure);

        // Re-apply effects AFTER structure rebuild created the final DOM.
        try {
          if (w.WPBC_BFB_Settings_Effects && typeof w.WPBC_BFB_Settings_Effects.reapply_after_canvas === 'function') {
            w.WPBC_BFB_Settings_Effects.reapply_after_canvas(data.settings, {
              source: 'ajax_load',
              form_name: cfg.form_name || 'standard'
            });
          }
        } catch (_e_fx) {}
        return true;
      }

      // IMPORTANT: Legacy load is still a valid "loaded" state.
      // Create a blank page (so the canvas isn't empty), and DO NOT fallback to example.
      this.add_page();
      try {
        if (w.WPBC_BFB_Settings_Effects && typeof w.WPBC_BFB_Settings_Effects.reapply_after_canvas === 'function') {
          w.WPBC_BFB_Settings_Effects.reapply_after_canvas(data.settings, {
            source: 'ajax_load_legacy',
            form_name: cfg.form_name || 'standard'
          });
        }
      } catch (_e_fx2) {}
      jQuery('.wpbc_bfb__top_tab_section__builder_tab .wpbc_spins_loading_container').parents('.wpbc_bfb__panel--preview').remove();
      // Optional: one-time notice for legacy.
      try {
        if (engine && engine.indexOf('legacy_') === 0 && typeof window.wpbc_admin_show_message === 'function') {
          window.wpbc_admin_show_message('Loaded legacy form. Use “Import from Simple Form” to convert to Builder.', 'warning', 6000);
        }
      } catch (_e2) {}
      return true;
    }

    // == Auto-open "Apply Template" modal ==
    /**
     * Auto-open "Apply Template" modal if URL has:
     *   &auto_open_template=Service+Duration
     *
     * This will prefill the modal search input and trigger server-side search
     * (title / slug / description) via your templates listing endpoint.
     *
     * Security:
     * - decodes safely
     * - strips control chars
     * - clamps length
     * - never injects HTML (only sets input.value)
     *
     * @returns {Promise<boolean>} True if auto-open was triggered.
     */
    async _auto_open_apply_template_modal_from_url() {
      try {
        // One-time per page load (avoid double open when called from multiple paths).
        if (window.__wpbc_bfb_auto_open_template_done) {
          return false;
        }

        // Read raw query param.
        const href = String(window.location && window.location.href ? window.location.href : '');
        if (!href) {
          return false;
        }
        let raw_value = '';
        try {
          const u = new URL(href);
          raw_value = u.searchParams.get('auto_open_template') || '';
        } catch (_e0) {
          // Fallback minimal parser (should rarely happen).
          const m = href.match(/[?&]auto_open_template=([^&#]*)/i);
          raw_value = m && m[1] ? m[1] : '';
        }
        raw_value = String(raw_value || '');

        // URLSearchParams usually decodes, but we also normalize "+" -> " " for safety.
        // If already decoded, this is harmless.
        raw_value = raw_value.replace(/\+/g, ' ');

        // Try decodeURIComponent (in case fallback parser captured encoded string).
        try {
          raw_value = decodeURIComponent(raw_value);
        } catch (_e1) {}

        // Sanitize: remove control chars, trim, collapse spaces.
        let search_key = raw_value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();

        // Normalize OR separator so URL separator "^" becomes UI separator "|".
        try {
          const sep = cfg && cfg.template_search_or_sep ? String(cfg.template_search_or_sep) : '|';
          const urlSep = cfg && cfg.template_search_or_sep_url ? String(cfg.template_search_or_sep_url) : '^';
          const escSep = String(sep).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const escUrlSep = String(urlSep).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

          // Convert URL separator into UI separator.
          if (urlSep && urlSep !== sep) {
            search_key = search_key.replace(new RegExp('\\s*' + escUrlSep + '\\s*', 'g'), sep);
          }

          // Normalize UI separator.
          search_key = search_key.replace(new RegExp('\\s*' + escSep + '\\s*', 'g'), sep);
          search_key = search_key.replace(new RegExp(escSep + '{2,}', 'g'), sep);
          search_key = search_key.replace(new RegExp('^' + escSep + '+|' + escSep + '+$', 'g'), '').trim();
        } catch (_e_sep) {}

        // Clamp length (avoid silly URLs).
        if (search_key.length > 80) {
          search_key = search_key.slice(0, 80).trim();
        }
        if (!search_key) {
          return false;
        }

        // Mark as handled (we have a real value).
        window.__wpbc_bfb_auto_open_template_done = true;

        // Wait for the modal helper to exist (script load-order safe).
        const ready = await this._wait_for_apply_template_search_fn(3500);
        if (!ready) {
          // Silent fail (or log in dev).
          try {
            console.warn('WPBC BFB: apply template modal helper not ready (auto_open_template skipped).');
          } catch (_e2) {}
          return false;
        }

        // Open modal with prefilled search and preselect the first non-blank result.
        window.wpbc_bfb__menu_forms__apply_template_search(search_key, null, {
          auto_select_first_real: true
        });
        return true;
      } catch (_e3) {
        return false;
      }
    }

    /**
     * Wait until wpbc_bfb__menu_forms__apply_template_search() exists.
     *
     * @param {number} timeout_ms
     * @returns {Promise<boolean>}
     */
    _wait_for_apply_template_search_fn(timeout_ms) {
      timeout_ms = parseInt(timeout_ms || 0, 10);
      if (!timeout_ms || timeout_ms < 200) {
        timeout_ms = 200;
      }
      return new Promise(resolve => {
        const started = Date.now();
        const is_ready = () => {
          return typeof window.wpbc_bfb__menu_forms__apply_template_search === 'function';
        };
        if (is_ready()) {
          return resolve(true);
        }
        const t = setInterval(() => {
          if (is_ready()) {
            clearInterval(t);
            return resolve(true);
          }
          if (Date.now() - started > timeout_ms) {
            clearInterval(t);
            return resolve(false);
          }
        }, 50);
      });
    }
    // =============================================================================================================

    /**
     * Load a module and initialize it.
     *
     * @param {Function} Module_Class - Module class reference.
     * @param {Object} [options = {}] - Optional module options.
     * @returns {WPBC_BFB_Module}
     */
    use_module(Module_Class, options = {}) {
      const mod = new Module_Class(this, options);
      if (typeof mod.init === 'function') {
        mod.init();
      }
      this._modules.push(mod);
      return mod;
    }

    /**
     * Dispose all listeners, observers, and Sortable instances created by the builder.
     *
     * @returns {void}
     */
    destroy() {
      // Mutation observer.
      if (this._usage_observer) {
        try {
          this._usage_observer.disconnect();
        } catch (e) {}
        this._usage_observer = null;
      }

      // Pages numbering observer.
      if (this._pages_numbering_observer) {
        try {
          this._pages_numbering_observer.disconnect();
        } catch (e) {}
        this._pages_numbering_observer = null;
      }

      // Registered DOM listeners.
      if (Array.isArray(this._handlers)) {
        this._handlers.forEach(({
          target,
          type,
          handler,
          opts
        }) => {
          try {
            target.removeEventListener(type, handler, opts);
          } catch (e) {
            // No-op.
          }
        });
        this._handlers = [];
      }

      // Sortable instances.
      if (this.sortable && typeof this.sortable.destroyAll === 'function') {
        this.sortable.destroyAll();
      }

      // Destroy registered modules.
      if (Array.isArray(this._modules)) {
        for (const mod of this._modules) {
          try {
            if (typeof mod.destroy === 'function') {
              mod.destroy();
            }
          } catch (e) {
            _wpbc?.dev?.error('WPBC_Form_Builder - Destroy registered modules', e);
          }
        }
        this._modules = [];
      }

      // Live region can stay for the page lifetime; remove if you want full cleanup.
      // if ( this._aria_live && this._aria_live.parentNode ) {
      // 	this._aria_live.parentNode.removeChild( this._aria_live );
      // 	this._aria_live = null;
      // }

      // Clear globals to help GC.
      this.inspector = null;
      this.pages_container = null;
    }

    /**
     * Initialize SortableJS on a container for fields or sections.
     *
     * @param {HTMLElement} container - Target DOM element.
     * @param {Function} [on_add_callback] - Optional custom handler for onAdd.
     * @returns {void}
     */
    init_sortable(container, on_add_callback = this.handle_on_add.bind(this)) {
      if (!container) return;
      if (typeof Sortable === 'undefined') return;
      // If container is not attached yet (e.g., freshly cloned), defer to next tick.
      if (!container.isConnected) {
        setTimeout(() => {
          if (container.isConnected) {
            this.sortable.ensure(container, 'canvas', {
              onAdd: on_add_callback
            });
          }
        }, 0);
        return;
      }
      this.sortable.ensure(container, 'canvas', {
        onAdd: on_add_callback
      });
    }

    /**
     * Handler when an item is added via drag-and-drop.
     * Applies usage limits, nesting checks, and builds new field if needed.
     *
     * @param {Object} evt - SortableJS event object.
     * @returns {void}
     */
    handle_on_add(evt) {
      if (!evt || !evt.item || !evt.to) {
        return;
      }
      let el = evt.item;

      // --- Section path. ------------------------------------------------------
      if (el.classList.contains('wpbc_bfb__section')) {
        const nesting_level = this.get_nesting_level(el);
        if (nesting_level >= this.max_nested_value) {
          alert('Too many nested sections.');
          el.remove();
          return;
        }
        this.init_all_nested_sortables(el);

        // Ensure UI is fully initialized for newly placed/moved sections.
        this.add_overlay_toolbar(el);
        const row = el.querySelector(':scope > .wpbc_bfb__row');
        if (row) {
          this._rebuild_resizers_for_row(row);
          this.layout.set_equal_bases(row, this.col_gap_percent);
        }
        this.usage.update_palette_ui();
        this.select_field(el, {
          scrollIntoView: true
        });
        return;
      }

      // --- Field path. --------------------------------------------------------
      const is_from_palette = this.palette_uls?.includes?.(evt.from);
      const paletteId = el?.dataset?.id;
      if (!paletteId) {
        console.warn('Dropped element missing data-id.', el);
        return;
      }
      if (is_from_palette) {
        // Read data before removing the temporary clone.
        const field_data = WPBC_Form_Builder_Helper.get_all_data_attributes(el);
        const usage_key = field_data.usage_key || paletteId;
        field_data.usage_key = usage_key;
        if ('uid' in field_data) {
          delete field_data.uid; // Guard: never carry a UID from palette/DOM clones.
        }

        // Remove Sortable's temporary clone so counts are accurate.
        el.remove();

        // Centralized usage gate.
        if (!this.usage.gate_or_alert(usage_key, {
          label: field_data.label || usage_key
        })) {
          return;
        }

        // Build and insert the real field node at the intended index.
        const rebuilt = this.build_field(field_data);
        if (!rebuilt) {
          return;
        }
        const selector = Sortable.get(evt.to)?.options?.draggable || '.wpbc_bfb__field, .wpbc_bfb__section';
        const scopedSelector = selector.split(',').map(s => `:scope > ${s.trim()}`).join(', ');
        const draggables = Array.from(evt.to.querySelectorAll(scopedSelector));
        const before = Number.isInteger(evt.newIndex) ? draggables[evt.newIndex] ?? null : null;
        evt.to.insertBefore(rebuilt, before);
        el = rebuilt; // Continue with the unified path below.
      } else {
        // Moving an existing field within the canvas. No usage delta here.
      }

      // Finalize: decorate, emit, hook, and select.
      this.decorate_field(el);
      this._emit_const(WPBC_BFB_Events.FIELD_ADD, {
        el,
        data: WPBC_Form_Builder_Helper.get_all_data_attributes(el)
      });
      this.usage.update_palette_ui();
      this.trigger_field_drop_callback(el, 'drop');
      this.select_field(el, {
        scrollIntoView: true
      });
    }

    /**
     * Call static on_field_drop method for supported field types.
     *
     * @param {HTMLElement} field_el - Field element to handle.
     * @param {string} context - Context of the event: 'drop' | 'load' | 'preview'.
     * @returns {void}
     */
    trigger_field_drop_callback(field_el, context = 'drop') {
      if (!field_el || !field_el.classList.contains('wpbc_bfb__field')) {
        return;
      }
      const field_data = WPBC_Form_Builder_Helper.get_all_data_attributes(field_el);
      const type = field_data.type;
      try {
        const FieldClass = this._getRenderer(type);
        if (FieldClass && typeof FieldClass.on_field_drop === 'function') {
          FieldClass.on_field_drop(field_data, field_el, {
            context
          });
        }
      } catch (err) {
        console.warn(`on_field_drop failed for type "${type}".`, err);
      }
    }

    /**
     * Calculate nesting depth of a section based on parent hierarchy.
     *
     * @param {HTMLElement} section_el - Target section element.
     * @returns {number} Nesting depth (0 = top-level).
     */
    get_nesting_level(section_el) {
      let level = 0;
      let parent = section_el.closest('.wpbc_bfb__column');
      while (parent) {
        const outer = parent.closest('.wpbc_bfb__section');
        if (!outer) {
          break;
        }
        level++;
        parent = outer.closest('.wpbc_bfb__column');
      }
      return level;
    }

    /**
     * Create a field DOM element from structured data.
     * Applies label, type, drag handle, and visual mode.
     *
     * @param {Object} field_data - Field properties (id, type, label, etc.).
     * @returns {HTMLElement|null} Built field element, or null on error/limit.
     */
    build_field(field_data) {
      if (!field_data || typeof field_data !== 'object') {
        console.warn('Invalid field data:', field_data);
        return WPBC_Form_Builder_Helper.create_element('div', 'wpbc_bfb__field is-invalid', 'Invalid field');
      }

      // Decide a desired id first (may come from user/palette).
      let desiredIdRaw;
      if (!field_data.id || '' === String(field_data.id).trim()) {
        const base = (field_data.label ? String(field_data.label) : field_data.type || 'field').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        desiredIdRaw = `${base || 'field'}-${Math.random().toString(36).slice(2, 7)}`;
      } else {
        desiredIdRaw = String(field_data.id);
      }

      // Sanitize the id the user provided.
      const desiredId = WPBC_BFB_Sanitize.sanitize_html_id(desiredIdRaw);

      // Usage key remains stable (palette sets usage_key; otherwise use *raw* user intent).
      let usageKey = field_data.usage_key || field_data.type || desiredIdRaw;
      // Normalize common aliases to palette ids (extend as needed).
      if (usageKey === 'input-text') {
        usageKey = 'text';
      }

      // Ensure the DOM/data-id we actually use is unique (post-sanitization).
      field_data.id = this.id.ensure_unique_field_id(desiredId);

      // Ensure name exists, sanitized, and unique.
      let desiredName = field_data.name != null ? field_data.name : field_data.id;
      desiredName = WPBC_BFB_Sanitize.sanitize_html_name(desiredName);
      field_data.name = this.id.ensure_unique_field_name(desiredName);

      // Check usage count.
      if (!this.usage.is_usage_ok(usageKey)) {
        console.warn(`Field "${usageKey}" skipped – exceeds usage limit.`);
        return null;
      }
      const el = WPBC_Form_Builder_Helper.create_element('div', 'wpbc_bfb__field');
      // Only this builder UID (do NOT allow overrides from incoming data).
      const uid = this._generate_uid('f');
      el.setAttribute('data-uid', uid);
      // Drop any upstream uid so set_data_attributes can’t clobber ours.
      const {
        uid: _discardUid,
        ...safeData
      } = field_data || {};
      WPBC_Form_Builder_Helper.set_data_attributes(el, {
        ...safeData,
        usage_key: usageKey
      });

      // reflect min width (purely visual; resizing enforcement happens in the resizer).
      const min_raw = String(field_data.min_width || '').trim();
      if (min_raw) {
        // let CSS do the parsing: supports px, %, rem, etc.
        el.style.minWidth = min_raw;
      }
      el.innerHTML = WPBC_Form_Builder_Helper.render_field_inner_html(field_data);
      this.decorate_field(el);
      return el;
    }

    /**
     * Enhance a field element with drag handle, delete, move buttons, or preview.
     *
     * @param {HTMLElement} field_el - Target field element.
     * @returns {void}
     */
    decorate_field(field_el) {
      if (!field_el || field_el.classList.contains('wpbc_bfb__section')) {
        return;
      }
      field_el.classList.add('wpbc_bfb__field');
      field_el.classList.add('wpbc_bfb__drag-anywhere'); // Lets grab the field card itself to drag (outside of overlay / inputs).

      // Render.
      if (this.preview_mode) {
        this.render_preview(field_el);
      } else {
        this.add_overlay_toolbar(field_el);
      }
    }

    /**
     * Add overlay toolbar to a field/section.
     *
     * @param {HTMLElement} field_el - Field or section element.
     * @returns {void}
     */
    add_overlay_toolbar(field_el) {
      WPBC_BFB_Overlay.ensure(this, field_el);
    }

    /**
     * Render a simplified visual representation of a field (Preview Mode).
     *
     * @param {HTMLElement} field_el - Target field element.
     * @returns {void}
     */
    render_preview(field_el) {
      if (!field_el || !this.preview_mode) {
        return;
      }
      const data = WPBC_Form_Builder_Helper.get_all_data_attributes(field_el);
      const type = data.type;
      const id = data.id || '';
      const hasExplicitLabel = Object.prototype.hasOwnProperty.call(data, 'label');
      // const label            = hasExplicitLabel ? data.label : id; //.

      try {
        const R = this._getRenderer(type);
        if (R && typeof R.render === 'function') {
          const ctx = {
            mode: 'preview',
            builder: this,
            tpl: id => window.wp && wp.template ? wp.template(id) : null,
            sanit: WPBC_BFB_Sanitize
          };
          // Renderer is responsible for writing to field_el.innerHTML.
          R.render(field_el, data, ctx);
          field_el.classList.add('wpbc_bfb__preview-rendered');
        } else {
          if (type) {
            // console.warn( `No renderer found for field type: ${type}.` );
            w._wpbc?.dev?.once('render_preview', `No renderer found for field type: ${type}.`, R);
          }
          field_el.innerHTML = WPBC_Form_Builder_Helper.render_field_inner_html(data);
        }
      } catch (err) {
        console.error('Renderer error.', err);
        field_el.innerHTML = WPBC_Form_Builder_Helper.render_field_inner_html(data);
      }
      this.add_overlay_toolbar(field_el);

      // Optional hook after DOM is in place.
      try {
        const R = this._getRenderer(type);
        // New contract: prefer hydrate(); fall back to legacy after_render if present.
        if (R && typeof R.hydrate === 'function') {
          R.hydrate(field_el, data, {
            mode: 'preview',
            builder: this,
            tpl: id => window.wp && wp.template ? wp.template(id) : null,
            sanit: WPBC_BFB_Sanitize
          });
        } else if (R && typeof R.after_render === 'function') {
          R.after_render(data, field_el); // legacy compatibility.
        }
      } catch (err2) {
        console.warn('after_render hook failed.', err2);
      }
    }

    /**
     * Move an element (field/section) up or down in its parent container.
     *
     * @param {HTMLElement} el - Target element to move.
     * @param {string} direction - 'up' or 'down'.
     * @returns {void}
     */
    move_item(el, direction) {
      const container = el?.parentElement;
      if (!container) {
        return;
      }
      const siblings = Array.from(container.children).filter(child => child.classList.contains('wpbc_bfb__field') || child.classList.contains('wpbc_bfb__section'));
      const current_index = siblings.indexOf(el);
      if (current_index === -1) {
        return;
      }
      const new_index = direction === 'up' ? current_index - 1 : current_index + 1;
      if (new_index < 0 || new_index >= siblings.length) {
        return;
      }
      const reference_node = siblings[new_index];
      if (direction === 'up') {
        container.insertBefore(el, reference_node);
      }
      if (direction === 'down') {
        container.insertBefore(el, reference_node.nextSibling);
      }
    }

    /**
     * Set the number of columns for a given section element.
     *
     * - Increasing: appends new empty columns and resizers, (re)inits Sortable, and equalizes widths.
     * - Decreasing: moves children of removed columns into the previous column, removes columns/resizers,
     * refreshes Sortable, and equalizes widths.
     *
     * @param {HTMLElement} section_el - The .wpbc_bfb__section element to mutate.
     * @param {number} new_count_raw - Desired column count.
     * @returns {void}
     */
    set_section_columns(section_el, new_count_raw) {
      if (!section_el || !section_el.classList.contains('wpbc_bfb__section')) {
        return;
      }
      const row = section_el.querySelector(':scope > .wpbc_bfb__row');
      if (!row) {
        return;
      }

      // Normalize and clamp count (supports 1..4; extend if needed).
      const old_cols = this._get_row_cols(row);
      const current = old_cols.length || 1;
      const min_c = 1;
      const max_c = 4;
      const target = Math.max(min_c, Math.min(max_c, parseInt(new_count_raw, 10) || current));
      if (target === current) {
        return;
      }

      // Increasing columns -> append new columns at the end.
      if (target > current) {
        for (let i = current; i < target; i++) {
          // TODO FIX: remove stray "wpbc__field" class; keep canonical column class only. For now it is required.
          const col = WPBC_Form_Builder_Helper.create_element('div', 'wpbc_bfb__column wpbc__field');
          // Give it some initial basis; will be normalized after.
          col.style.flexBasis = 100 / target + '%';
          // Make this column a drop target.
          this.init_sortable?.(col);
          row.appendChild(col);
        }
        this._rebuild_resizers_for_row(row);
        // Equalize widths considering gap.
        this.layout.set_equal_bases(row, this.col_gap_percent);

        // Overlay: ensure the layout preset chips are present for >1 columns.
        this.add_overlay_toolbar(section_el);

        // Notify listeners (e.g., Min-Width Guard) that structure changed.
        this.bus.emit(WPBC_BFB_Events.STRUCTURE_CHANGE, {
          source: 'columns-change',
          section: section_el,
          count: target
        });
        return;
      }

      // Decreasing columns -> merge contents of trailing columns into the previous one, then remove.
      if (target < current) {
        // We’ll always remove from the end down to the target count,
        // moving all children of the last column into the previous column.
        for (let i = current; i > target; i--) {
          // Recompute current list each iteration.
          const cols_now = this._get_row_cols(row);
          const last = cols_now[cols_now.length - 1];
          const prev = cols_now[cols_now.length - 2] || null;
          if (last && prev) {
            // Move children (sections or fields) to previous column.
            while (last.firstChild) {
              prev.appendChild(last.firstChild);
            }
            // Remove last column.
            last.remove();
          }
        }

        // Rebuild resizers and refresh Sortable on the surviving columns.
        this._rebuild_resizers_for_row(row);
        this._get_row_cols(row).forEach(col => {
          // If Sortable missing, init; if present, do nothing (Sortable.get returns instance).
          if (typeof Sortable !== 'undefined' && !Sortable.get?.(col)) {
            this.init_sortable?.(col);
          }
        });

        // Normalize widths.
        const computed = this.layout.compute_effective_bases_from_row(row, this.col_gap_percent);
        this.layout.apply_bases_to_row(row, computed.bases);

        // Overlay: hide layout presets if single-column now; ensure toolbar re-checks.
        this.add_overlay_toolbar(section_el);

        // Notify listeners (e.g., Min-Width Guard) that structure changed.
        this.bus.emit(WPBC_BFB_Events.STRUCTURE_CHANGE, {
          source: 'columns-change',
          section: section_el,
          count: target
        });
      }
    }

    /**
     * Public API: set preview mode and (optionally) rebuild the canvas.
     *
     * @param {boolean} enabled
     * @param {Object}  [opts]
     * @param {boolean} [opts.rebuild=true]
     * @param {boolean} [opts.reinit=true]
     * @param {string}  [opts.source='settings']
     */
    set_preview_mode(enabled, opts = {}) {
      const next = !!enabled;
      const rebuild = opts.rebuild !== false;
      const reinit = opts.reinit !== false;
      if (next === this.preview_mode) {
        return;
      }
      this.preview_mode = next;

      // Rebuild DOM so fields/sections render according to the new mode.
      if (rebuild) {
        this.load_saved_structure(this.get_structure(), {
          deferIfTyping: true
        });

        // Some renderers rely on on_field_drop hooks to (re)wire themselves.
        if (reinit) {
          this._reinit_all_fields('preview');
        }
      }

      // Optional event (safe fallback string if constant doesn't exist).
      try {
        const ev = window.WPBC_BFB_Core?.WPBC_BFB_Events?.PREVIEW_MODE_CHANGE || 'wpbc:bfb:preview-mode-change';
        this.bus?.emit?.(ev, {
          enabled: next,
          source: opts.source || 'builder'
        });
      } catch (_) {}
    }

    /**
     * Public API: refresh canvas previews without changing preview_mode.
     *
     * @param {Object}  [opts]
     * @param {boolean} [opts.hard=true]              Re-render all fields; false => only selected.
     * @param {boolean} [opts.rebuild=true]           If hard: rebuild via load_saved_structure().
     * @param {boolean} [opts.reinit=true]            If hard+rebuild: call _reinit_all_fields('preview').
     * @param {boolean} [opts.restore_selection=true] Restore previously selected field.
     * @param {boolean} [opts.restore_scroll=true]    Restore canvas scroll.
     * @param {boolean} [opts.silent_inspector=false] Skip Inspector sync to avoid loops.
     * @param {string}  [opts.source='settings']      Caller tag for logs/events.
     */
    refresh_canvas(opts = {}) {
      if (this.__refreshing_canvas) {
        return;
      }
      this.__refreshing_canvas = true;
      const hard = opts.hard !== false;
      const rebuild = opts.rebuild !== false;
      const reinit = opts.reinit !== false;
      const restore_selection = opts.restore_selection !== false;
      const restore_scroll = opts.restore_scroll !== false;
      const source = opts.source || 'builder';
      const silent_inspector = opts.silent_inspector === true;
      const evs = window.WPBC_BFB_Core && window.WPBC_BFB_Core.WPBC_BFB_Events || {};
      const EV_BEFORE = evs.CANVAS_REFRESH || 'wpbc:bfb:canvas-refresh';
      const EV_AFTER = evs.CANVAS_REFRESHED || 'wpbc:bfb:canvas-refreshed';
      try {
        // Snapshot UI state.
        const in_preview = !!this.preview_mode;
        const canvas = this._canvas_root || document.querySelector('.wpbc_bfb__canvas') || document.body;
        const sc_top = restore_scroll ? canvas ? canvas.scrollTop : 0 : 0;
        let sel_el = null,
          sel_id = null;
        if (restore_selection && typeof this.get_selected_field === 'function') {
          sel_el = this.get_selected_field();
          if (sel_el && sel_el.getAttribute) {
            sel_id = sel_el.getAttribute('data-id');
          }
        }

        // Signal "before" for packs that want to teardown overlays.
        try {
          this.bus && this.bus.emit && this.bus.emit(EV_BEFORE, {
            mode: hard ? 'hard' : 'soft',
            source: source,
            preview: in_preview
          });
        } catch (_) {}

        // Do the work.
        if (!in_preview) {
          // Not in preview: nothing to render, but still emit AFTER later.
        } else if (hard) {
          if (rebuild) {
            this.load_saved_structure(this.get_structure(), {
              deferIfTyping: true
            });
            if (reinit) {
              this._reinit_all_fields('preview');
            }
          } else if (typeof this.render_preview_all === 'function') {
            this.render_preview_all();
            // Some packs initialize in on_field_drop(); hydrate them for soft hard-refresh.
            this._reinit_all_fields('preview');
          } else {
            const nodes = document.querySelectorAll('.wpbc_bfb__field');
            for (let i = 0; i < nodes.length; i++) {
              this.render_preview(nodes[i], {
                force: true
              });
            }
          }
        } else {
          // soft ????
          if (sel_el) {
            this.render_preview(sel_el, {
              force: true
            });
          }
        }

        // Restore selection + scroll.
        if (restore_selection && sel_id && typeof this.select_by_data_id === 'function') {
          this.select_by_data_id(sel_id, {
            silent: true
          });
        }
        if (restore_scroll && canvas) {
          canvas.scrollTop = sc_top;
        }

        // Optional bridge: ask Inspector to sync to the selected element (unless silenced).
        if (!silent_inspector) {
          try {
            this._inspector_bridge && this._inspector_bridge.sync_from_selected && this._inspector_bridge.sync_from_selected();
          } catch (_) {}
        }

        // Signal "after" so packs can re-init widgets (time selector, masks, etc.).
        try {
          this.bus && this.bus.emit && this.bus.emit(EV_AFTER, {
            mode: hard ? 'hard' : 'soft',
            source: source,
            preview: in_preview
          });
        } catch (_) {}
      } finally {
        this.__refreshing_canvas = false;
      }
    }

    /**
     * Optional convenience: render all previews (no rebuild).
     * Useful if you want a fast "hard" refresh without structure reload.
     */
    render_preview_all() {
      const root = this.pages_container || document;
      const nodes = root.querySelectorAll('.wpbc_bfb__panel--preview .wpbc_bfb__field');
      for (let i = 0; i < nodes.length; i++) {
        this.render_preview(nodes[i], {
          force: true
        });
      }
    }

    /**
     * Duplicate a field or section and insert the copy right after the original.
     * - Fields: respects usage limits; generates new unique id/name/html_id + uid; re-renders preview/overlay.
     * - Sections: deep-clones; makes all contained fields unique; re-inits resizers/sortables; re-renders.
     *
     * @param {HTMLElement} el - The .wpbc_bfb__field or .wpbc_bfb__section to duplicate.
     * @returns {HTMLElement|null} The newly inserted copy, or null if blocked (e.g., usage limits).
     */
    duplicate_item(el) {
      if (!el || !(el.classList?.contains('wpbc_bfb__field') || el.classList?.contains('wpbc_bfb__section'))) {
        return null;
      }
      if (el.classList.contains('wpbc_bfb__field')) {
        return this._duplicate_field(el);
      }
      if (el.classList.contains('wpbc_bfb__section')) {
        return this._duplicate_section(el);
      }
      return null;
    }

    /**
     * Duplicate a single field node.
     * Gate by usage limit, rebuild via build_field() so all invariants stay consistent.
     *
     * @private
     * @param {HTMLElement} field_el
     * @returns {HTMLElement|null}
     */
    _duplicate_field(field_el) {
      const data = WPBC_Form_Builder_Helper.get_all_data_attributes(field_el);
      const usageKey = field_el.dataset.usage_key || data.usage_key || data.type || 'field';

      // Respect usage limits.
      if (!this.usage.gate_or_alert(usageKey, {
        label: data.label || usageKey
      })) {
        return null;
      }

      // Build a fresh field; let the builder assign unique id/name/html_id and uid.
      const toBuild = {
        ...data
      };
      // Clear identifiers to force uniqueness on the duplicate.
      delete toBuild.id;
      delete toBuild.name;
      if ('html_id' in toBuild) delete toBuild.html_id;
      // VERY IMPORTANT!: drop the original UID so build_field creates a new one.
      if ('uid' in toBuild) {
        delete toBuild.uid;
      }
      const copy = this.build_field(toBuild);
      if (!copy) return null;
      if (copy.hasAttribute('data-draggable')) {
        copy.removeAttribute('data-draggable');
      }
      copy.classList.add('wpbc_bfb__drag-anywhere');

      // Insert right after original.
      field_el.parentNode.insertBefore(copy, field_el.nextSibling);

      // Announce & hooks.
      this._emit_const(WPBC_BFB_Events.FIELD_ADD, {
        el: copy,
        data: WPBC_Form_Builder_Helper.get_all_data_attributes(copy)
      });
      this.usage.update_palette_ui();
      this.trigger_field_drop_callback(copy, 'drop');
      this.select_field(copy, {
        scrollIntoView: true
      });
      return copy;
    }

    /**
     * Duplicate a section (with all nested fields/sections).
     * Ensures every contained field has unique id/name/html_id and a new uid; re-inits resizers & sortables.
     *
     * @private
     * @param {HTMLElement} section_el - .wpbc_bfb__section
     * @returns {HTMLElement|null}
     */
    _duplicate_section(section_el) {
      if (!section_el || !section_el.classList?.contains('wpbc_bfb__section')) return null;

      // 1) Deep clone + scrub UI artifacts
      const clone = section_el.cloneNode(true);
      clone.querySelectorAll('.wpbc_bfb__overlay-controls,.sortable-ghost,.sortable-chosen,.sortable-fallback').forEach(n => n.remove());

      // Clear flags copied while typing/dragging that can disable DnD.
      const clearDragFlags = n => {
        n.removeAttribute('data-draggable');
        n.removeAttribute('draggable');
      };
      clearDragFlags(clone);
      clone.querySelectorAll('.wpbc_bfb__section, .wpbc_bfb__field').forEach(n => {
        clearDragFlags(n);
        if (n.classList.contains('wpbc_bfb__field')) {
          n.classList.add('wpbc_bfb__drag-anywhere');
        }
      });

      // 1.5) USAGE-LIMIT PREFLIGHT (BLOCK if limits would be exceeded)
      const pre = this._preflight_usage_for_clone(clone, /* strategy */'block'); // Strateg 'block' - show warning and do  not allow to make duplication!
      // const pre = this._preflight_usage_for_clone( clone, /* strategy */ 'strip' ); // Strateg 'strip' - auto-trim elements, from section,  ifthey  out of limits.
      if (!pre.ok) {
        const msg = pre.offenders.map(o => `- “${o.key}” — limit ${o.limit}; have ${o.used}, would add ${o.add}`).join('\n');
        alert(`Cannot duplicate section; usage limits would be exceeded:\n${msg}`);
        this._announce?.('Section duplication blocked by limits.');
        return null;
      }

      // 2) Insert after source
      section_el.insertAdjacentElement('afterend', clone);

      // 3) Make ids/names/uids unique via existing helpers
      this.pages_sections._retag_uids_in_subtree?.(clone);
      this.pages_sections._dedupe_subtree_strict?.(clone);

      // 4) Overlays (outer + ALL nested sections/fields)
      this.add_overlay_toolbar?.(clone);
      clone.querySelectorAll('.wpbc_bfb__section, .wpbc_bfb__field').forEach(el => this.add_overlay_toolbar?.(el));

      // 5) Sortable wiring using helpers
      //    - Sections sortable among siblings (outer + nested)
      this.pages_sections.init_section_sortable?.(clone);
      clone.querySelectorAll('.wpbc_bfb__section').forEach(s => this.pages_sections.init_section_sortable?.(s));

      //    - Field drop zones inside columns/containers.
      this.pages_sections.init_all_nested_sortables?.(clone);

      //    - Defensive pass: ensure every column actually has a Sortable instance
      clone.querySelectorAll('.wpbc_bfb__column').forEach(col => {
        if (typeof Sortable !== 'undefined' && !Sortable.get?.(col)) {
          this.init_sortable?.(col);
        }
      });

      // 6) Resizers (outer + nested) and normalize bases.
      this._init_resizers_for_section?.(clone);
      clone.querySelectorAll('.wpbc_bfb__section').forEach(s => this._init_resizers_for_section?.(s));
      clone.querySelectorAll('.wpbc_bfb__row').forEach(row => {
        const eff = this.layout.compute_effective_bases_from_row(row, this.col_gap_percent);
        this.layout.apply_bases_to_row(row, eff.bases);
      });

      // 7) Rehydrate field renderers (so widgets bind).
      clone.querySelectorAll('.wpbc_bfb__field').forEach(f => this.trigger_field_drop_callback?.(f, 'load'));

      // 8) Housekeeping/UI.
      this.usage?.update_palette_ui?.();
      this.select_field?.(clone, {
        scrollIntoView: true
      });
      this.bus?.emit?.(WPBC_BFB_Events.FIELD_ADD, {
        el: clone,
        id: clone.dataset.id,
        uid: clone.dataset.uid
      });
      return clone;
    }

    /**
     * Create & return a unique-ish uid similar to build_field() semantics.
     *
     * @private
     * @param {string} prefix
     * @returns {string}
     */
    _generate_uid(prefix = 'f') {
      return `${prefix}-${++this._uid_counter}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }

    /**
     * Remove all resizers in a section row and recreate them with working handlers.
     * (Needed because event listeners do not copy on cloneNode(true).)
     *
     * @private
     * @param {HTMLElement} section_el - The cloned .wpbc_bfb__section
     * @returns {void}
     */
    _init_resizers_for_section(section_el) {
      const row = section_el?.querySelector(':scope > .wpbc_bfb__row');
      if (!row) return;
      this._rebuild_resizers_for_row(row);
    }
  }

  // Bootstrap facility + auto-init on DOM ready.
  w.WPBC_BFB = w.WPBC_BFB || {};
  w.WPBC_BFB.bootstrap = function bootstrap(options = {}) {
    let b = null;
    try {
      b = new WPBC_Form_Builder(options);
    } catch (e) {
      console.error('WPBC_BFB bootstrap failed:', e);
      return null;
    }
    window.wpbc_bfb = b;
    // Resolve API 'ready' if it exists already; otherwise the API will resolve itself when created.
    if (window.wpbc_bfb_api && typeof window.wpbc_bfb_api._resolveReady === 'function') {
      window.wpbc_bfb_api._resolveReady(b);
    }
    return b;
  };

  /**
   * == Public, stable API of Booking Form Builder (BFB).
   *
   * Consumers should prefer: wpbc_bfb_api.on(WPBC_BFB_Events.FIELD_ADD, handler)
   */
  w.wpbc_bfb_api = function () {
    // 'ready' promise. Resolves once the builder instance exists.
    let _resolveReady;
    const ready = new Promise(r => {
      _resolveReady = r;
    });
    // Eject/resolve after a timeout so callers aren’t stuck forever:.
    setTimeout(() => {
      _resolveReady(window.wpbc_bfb || null);
    }, 3000);

    // If builder already exists (e.g., bootstrap ran earlier), resolve immediately.
    if (window.wpbc_bfb) {
      _resolveReady(window.wpbc_bfb);
    }
    return {
      ready,
      // internal hook used by bootstrap to resolve if API was created first.
      _resolveReady,
      /** @returns {HTMLElement|null} */
      get_selection_el() {
        const b = window.wpbc_bfb;
        return b?.get_selected_field?.() ?? null;
      },
      /** @returns {string|null} */
      get_selection_uid() {
        const b = window.wpbc_bfb;
        const el = b?.get_selected_field?.();
        return el?.dataset?.uid ?? null;
      },
      clear() {
        window.wpbc_bfb?.select_field?.(null);
      },
      /**
       * @param {string} uid
       * @param {Object} [opts={}]
       * @returns {boolean}
       */
      select_by_uid(uid, opts = {}) {
        const b = window.wpbc_bfb;
        const esc = WPBC_BFB_Sanitize.esc_attr_value_for_selector(uid);
        const el = b?.pages_container?.querySelector?.(`.wpbc_bfb__field[data-uid="${esc}"], .wpbc_bfb__section[data-uid="${esc}"]`);
        if (el) {
          b.select_field(el, opts);
        }
        return !!el;
      },
      /** @returns {Array} */
      get_structure() {
        return window.wpbc_bfb?.get_structure?.() ?? [];
      },
      /** @param {Array} s */
      load_structure(s) {
        window.wpbc_bfb?.load_saved_structure?.(s);
      },
      /** @returns {HTMLElement|undefined} */
      add_page() {
        return window.wpbc_bfb?.add_page?.();
      },
      on(event_name, handler) {
        window.wpbc_bfb?.bus?.on?.(event_name, handler);
      },
      off(event_name, handler) {
        window.wpbc_bfb?.bus?.off?.(event_name, handler);
      },
      /**
       * Dispose the active builder instance.
       *
       * @returns {void}
       */
      destroy() {
        window.wpbc_bfb?.destroy?.();
      }
    };
  }();

  // Convenience helpers (idempotent)
  if (window.wpbc_bfb_api) {
    // Sync: returns instance immediately or null
    window.wpbc_bfb_api.get_builder = window.wpbc_bfb_api.get_builder || function () {
      return window.wpbc_bfb || null;
    };

    // Async: always waits for readiness
    window.wpbc_bfb_api.get_builder_async = window.wpbc_bfb_api.get_builder_async || function () {
      return window.wpbc_bfb_api.ready.then(function (b) {
        return b || null;
      });
    };

    // Optional: run callback when ready (no repeated .then everywhere)
    window.wpbc_bfb_api.with_builder = window.wpbc_bfb_api.with_builder || function (fn) {
      return window.wpbc_bfb_api.ready.then(function (b) {
        if (b && typeof fn === 'function') {
          fn(b);
        }
        return b || null;
      });
    };
  }

  // Auto‑bootstrap on DOM ready.
  (function initBuilderWhenReady() {
    const start = () => {
      // Allow PHP to pass initial options to avoid settings flicker.
      // Example: window.wpbc_bfb_bootstrap_opts = { preview_mode: true, col_gap_percent: 3 };.
      const boot_opts = window.wpbc_bfb_bootstrap_opts && typeof window.wpbc_bfb_bootstrap_opts === 'object' ? window.wpbc_bfb_bootstrap_opts : {};
      window.WPBC_BFB.bootstrap(boot_opts);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, {
        once: true
      });
    } else {
      start();
    }
  })();

  // One-time cleanup: ensure sections don’t have the field class. (old markup hygiene).
  document.querySelectorAll('.wpbc_bfb__section.wpbc_bfb__field').forEach(el => el.classList.remove('wpbc_bfb__field'));

  /**
   * Empty-space clicks -> dispatch a single event; central listener does the clearing.
   * One central listener reacts to that event and does the clearing + inspector reset.
   */
  if (window.jQuery) {
    jQuery(function ($) {
      // Elements where clicks should NOT clear selection.
      const KEEP_CLICK_SEL = ['.wpbc_bfb__field', '.wpbc_bfb__section', '.wpbc_bfb__overlay-controls', '.wpbc_bfb__layout_picker', '.wpbc_bfb__drag-handle',
      // Inspector / palette surfaces.
      '#wpbc_bfb__inspector', '.wpbc_bfb__inspector', '.wpbc_bfb__panel_field_types__ul', '.wpbc_bfb__palette',
      // Generic interactive.
      'input', 'textarea', 'select', 'button', 'label', 'a,[role=button],[contenteditable]',
      // Common popups/widgets.
      '.tippy-box', '.datepick', '.simplebar-scrollbar'].join(',');

      /**
       * Reset the inspector/palette empty state UI.
       *
       * @returns {void}
       */
      function resetInspectorUI() {
        const $all = $('#wpbc_bfb__inspector, .wpbc_bfb__inspector, .wpbc_bfb__palette, .wpbc_bfb__options_panel');
        if (!$all.length) return;
        $all.removeClass('has-selection is-active');
        $all.each(function () {
          const $pal = jQuery(this);
          $pal.find('[data-for-uid],[data-for-field],[data-panel="field"],[role="tabpanel"]').prop('hidden', true).addClass('is-hidden');
          $pal.find('[role="tab"]').attr({
            'aria-selected': 'false',
            'tabindex': '-1'
          }).removeClass('is-active');
          $pal.find('.wpbc_bfb__inspector-empty, .wpbc_bfb__empty_state, [data-empty-state="true"]').removeAttr('hidden').removeClass('is-hidden');
        });
      }
      const root = document.querySelector('.wpbc_settings_page_content');
      if (!root) {
        return;
      }

      /**
       * Handle clear-selection requests from ESC/empty-space and sync with builder.
       *
       * @param {CustomEvent} evt - The event carrying optional `detail.source`.
       * @returns {void}
       */
      function handleClearSelection(evt) {
        const src = evt?.detail?.source;

        // If this is the builder telling us it already cleared selection,
        // just sync the surrounding UI and exit.
        if (src === 'builder') {
          resetInspectorUI();
          return;
        }

        // Otherwise it's a request to clear (ESC, empty space, etc.).
        if (window.wpbc_bfb_api && typeof window.wpbc_bfb_api.clear === 'function') {
          window.wpbc_bfb_api.clear(); // This will emit the 'builder' notification next.
        } else {
          // Fallback if the API isn't available.
          jQuery('.is-selected, .wpbc_bfb__field--active, .wpbc_bfb__section--active').removeClass('is-selected wpbc_bfb__field--active wpbc_bfb__section--active');
          resetInspectorUI();
        }
      }

      // Listen globally for clear-selection notifications.
      const EV = WPBC_BFB_Events || {};
      document.addEventListener(EV.CLEAR_SELECTION || 'wpbc:bfb:clear-selection', handleClearSelection);

      // Capture clicks; only dispatch the event (no direct clearing here).
      root.addEventListener('click', function (e) {
        const $t = $(e.target);

        // Ignore clicks inside interactive / builder controls.
        if ($t.closest(KEEP_CLICK_SEL).length) {
          return;
        }

        // Ignore mouseup after selecting text.
        if (window.getSelection && String(window.getSelection()).trim() !== '') {
          return;
        }

        // Dispatch the single event; let the listener do the work.
        const evt = new CustomEvent('wpbc:bfb:clear-selection', {
          detail: {
            source: 'empty-space-click',
            originalEvent: e
          }
        });
        document.dispatchEvent(evt);
      }, true);
    });
  } // end jQuery guard
})(window);

/**
 * Usage examples:
 *
window.wpbc_bfb_api.with_builder(function (B) {
	B.set_preview_mode(enabled, { rebuild: true, reinit: true, source: 'settings-effects' });
});

 */
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5jbHVkZXMvcGFnZS1mb3JtLWJ1aWxkZXIvX291dC9iZmItYnVpbGRlci5qcyIsIm5hbWVzIjpbIndwYmNfYmZiX19kaXNwYXRjaF9ldmVudF9zYWZlIiwibmFtZSIsImRldGFpbCIsIndpbmRvdyIsIkN1c3RvbUV2ZW50IiwiZG9jdW1lbnQiLCJkaXNwYXRjaEV2ZW50IiwiX2UiLCJldiIsImNyZWF0ZUV2ZW50IiwiaW5pdEN1c3RvbUV2ZW50IiwiX2UyIiwidyIsIldQQkNfQkZCX1Nhbml0aXplIiwiV1BCQ19CRkJfSWRTZXJ2aWNlIiwiV1BCQ19CRkJfTGF5b3V0U2VydmljZSIsIldQQkNfQkZCX1VzYWdlTGltaXRTZXJ2aWNlIiwiV1BCQ19CRkJfRXZlbnRzIiwiV1BCQ19CRkJfRXZlbnRCdXMiLCJXUEJDX0JGQl9Tb3J0YWJsZU1hbmFnZXIiLCJXUEJDX0Zvcm1fQnVpbGRlcl9IZWxwZXIiLCJXUEJDX0JGQl9GaWVsZF9SZW5kZXJlcl9SZWdpc3RyeSIsIldQQkNfQkZCX0NvcmUiLCJXUEJDX0JGQl9Nb2R1bGUiLCJXUEJDX0JGQl9PdmVybGF5IiwiV1BCQ19CRkJfU2VsZWN0aW9uX0NvbnRyb2xsZXIiLCJXUEJDX0JGQl9JbnNwZWN0b3JfQnJpZGdlIiwiV1BCQ19CRkJfS2V5Ym9hcmRfQ29udHJvbGxlciIsIldQQkNfQkZCX1Jlc2l6ZV9Db250cm9sbGVyIiwiV1BCQ19CRkJfUGFnZXNfU2VjdGlvbnMiLCJXUEJDX0JGQl9TdHJ1Y3R1cmVfSU8iLCJXUEJDX0JGQl9NaW5fV2lkdGhfR3VhcmQiLCJVSSIsIndwYmNfYmZiX19wb3N0X2FqYXhfcHJvbWlzZSIsInVybCIsImRhdGEiLCJQcm9taXNlIiwicmVzb2x2ZSIsInhociIsIlhNTEh0dHBSZXF1ZXN0Iiwib3BlbiIsInNldFJlcXVlc3RIZWFkZXIiLCJvbnJlYWR5c3RhdGVjaGFuZ2UiLCJyZWFkeVN0YXRlIiwic3RhdHVzIiwidGV4dCIsInJlc3BvbnNlVGV4dCIsInBhaXJzIiwiayIsIk9iamVjdCIsInByb3RvdHlwZSIsImhhc093blByb3BlcnR5IiwiY2FsbCIsInB1c2giLCJlbmNvZGVVUklDb21wb25lbnQiLCJzZW5kIiwiam9pbiIsIldQQkNfRm9ybV9CdWlsZGVyIiwiY29uc3RydWN0b3IiLCJvcHRzIiwicHJvdmlkZWRQYWxldHRlcyIsIkFycmF5IiwiaXNBcnJheSIsInBhbGV0dGVfdWxzIiwicGFsZXR0ZV91bCIsImxlbmd0aCIsImZyb20iLCJxdWVyeVNlbGVjdG9yQWxsIiwicGFnZXNfY29udGFpbmVyIiwiZ2V0RWxlbWVudEJ5SWQiLCJFcnJvciIsInBhZ2VfY291bnRlciIsInNlY3Rpb25fY291bnRlciIsIm1heF9uZXN0ZWRfdmFsdWUiLCJOdW1iZXIiLCJpc0Zpbml0ZSIsInByZXZpZXdfbW9kZSIsInVuZGVmaW5lZCIsImNvbF9nYXBfcGVyY2VudCIsIl91aWRfY291bnRlciIsImlkIiwibGF5b3V0IiwidXNhZ2UiLCJidXMiLCJfaGFuZGxlcnMiLCJzb3J0YWJsZSIsIl9tb2R1bGVzIiwidXNlX21vZHVsZSIsIl9pbml0IiwiX2JpbmRfZXZlbnRzIiwiX2VtaXRfY29uc3QiLCJ0eXBlIiwiZW1pdCIsIl9maW5kX25laWdoYm9yX3NlbGVjdGFibGUiLCJlbCIsInBhcmVudEVsZW1lbnQiLCJhbGwiLCJjaGlsZHJlbiIsImZpbHRlciIsIm4iLCJjbGFzc0xpc3QiLCJjb250YWlucyIsImkiLCJpbmRleE9mIiwicGFnZSIsImNsb3Nlc3QiLCJjYW5kaWRhdGUiLCJxdWVyeVNlbGVjdG9yIiwiU29ydGFibGUiLCJjb25zb2xlIiwiZXJyb3IiLCJ3YXJuIiwiZm9yRWFjaCIsInVsIiwiZW5zdXJlIiwid2FpdEZvclJlbmRlcmVycyIsImhhc1JlZ2lzdHJ5IiwiZ2V0Iiwic3RhcnRlZCIsIkRhdGUiLCJub3ciLCJzZXRJbnRlcnZhbCIsIm9rIiwidGltZWRPdXQiLCJjbGVhckludGVydmFsIiwic3RhcnRMb2FkIiwiciIsInNldFRpbWVvdXQiLCJsb2FkZWQiLCJfYXV0b19sb2FkX2luaXRpYWxfZm9ybV9mcm9tX2FqYXgiLCJfYXV0b19vcGVuX2FwcGx5X3RlbXBsYXRlX21vZGFsX2Zyb21fdXJsIiwiY2ZnIiwiV1BCQ19CRkJfQWpheCIsImZhbGxiYWNrX21vZGUiLCJTdHJpbmciLCJpbml0aWFsX2xvYWRfZmFsbGJhY2siLCJ0b0xvd2VyQ2FzZSIsImFkZF9wYWdlIiwiZXhhbXBsZV9zdHJ1Y3R1cmUiLCJ3cGJjX2JmYl9fZm9ybV9zdHJ1Y3R1cmVfX2dldF9leGFtcGxlIiwibG9hZF9zYXZlZF9zdHJ1Y3R1cmUiLCJhZGRFdmVudExpc3RlbmVyIiwiX3N0YXJ0X3VzYWdlX29ic2VydmVyIiwiX3N0YXJ0X3BhZ2VzX251bWJlcmluZ19vYnNlcnZlciIsIl9nZXRSZW5kZXJlciIsIl91c2FnZV9vYnNlcnZlciIsInJlZnJlc2giLCJkZWJvdW5jZSIsInVwZGF0ZV9wYWxldHRlX3VpIiwib2JzZXJ2ZSIsImNoaWxkTGlzdCIsInN1YnRyZWUiLCJlIiwiX3dwYmMiLCJkZXYiLCJjb25maWciLCJhdHRyaWJ1dGVzIiwiYXR0cmlidXRlRmlsdGVyIiwiTXV0YXRpb25PYnNlcnZlciIsIl9hZGRfZHJhZ2dpbmdfY2xhc3MiLCJjb2wiLCJhZGQiLCJfcmVtb3ZlX2RyYWdnaW5nX2NsYXNzIiwicmVtb3ZlIiwiYWRkX3BhZ2VfYnRuIiwiX29uIiwicHJldmVudERlZmF1bHQiLCJfYW5ub3VuY2UiLCJmIiwidGFyZ2V0Iiwic2V0QXR0cmlidXRlIiwicmVtb3ZlQXR0cmlidXRlIiwiX3JlaW5pdF9hbGxfZmllbGRzIiwiY29udGV4dCIsImZpZWxkX2VsIiwidHJpZ2dlcl9maWVsZF9kcm9wX2NhbGxiYWNrIiwiX2dldF9yb3dfY29scyIsInJvd19lbCIsIl9nZXRfcGFnZXNfaW5fZG9tX29yZGVyIiwiX2dldF9wYWdlX251bWJlcl9oZWFkaW5nX2VsIiwicGFnZV9lbCIsIl9zZXRfcGFnZV9udW1iZXJfaGVhZGluZ190ZXh0IiwiaGVhZGluZ19lbCIsInBhZ2VfbnVtYmVyIiwidGV4dF9ub2RlcyIsImNoaWxkTm9kZXMiLCJub2RlVHlwZSIsInJhdyIsIm5vZGVWYWx1ZSIsInJlcGxhY2UiLCJ0cmltIiwibmV4dCIsInRlc3QiLCJpbnNlcnRCZWZvcmUiLCJjcmVhdGVUZXh0Tm9kZSIsImZpcnN0Q2hpbGQiLCJyZW51bWJlcl9wYWdlc19pbl9jYW52YXMiLCJzb3VyY2UiLCJwYWdlcyIsIlBBR0VTX1JFTlVNQkVSRUQiLCJfcGFnZXNfbnVtYmVyaW5nX29ic2VydmVyIiwiZG9fcmVudW1iZXIiLCJtdXRhdGlvbnMiLCJ0b3VjaGVkX3BhZ2VzIiwibSIsIm5vZGVzIiwiY29uY2F0IiwiYWRkZWROb2RlcyIsInJlbW92ZWROb2RlcyIsIl9iaW5kX3Jlc2l6ZXIiLCJyZXNpemVyIiwiaGFuZGxlciIsImluaXRfcmVzaXplX2hhbmRsZXIiLCJtc2ciLCJXUEJDX0RFVl9TVFJJQ1QiLCJsYXRlIiwiaXNDb25uZWN0ZWQiLCJfY3JlYXRlX3Jlc2l6ZXIiLCJjcmVhdGVfZWxlbWVudCIsIl9yZWJ1aWxkX3Jlc2l6ZXJzX2Zvcl9yb3ciLCJjb2xzIiwiaW5zZXJ0QWRqYWNlbnRFbGVtZW50IiwiX3NldF9maWVsZF9pZCIsIm5ld0lkUmF3IiwidW5pcXVlIiwic2V0X2ZpZWxkX2lkIiwicmVuZGVyX3ByZXZpZXciLCJfc2V0X2ZpZWxkX25hbWUiLCJuZXdOYW1lUmF3Iiwic2V0X2ZpZWxkX25hbWUiLCJfc2V0X2ZpZWxkX2h0bWxfaWQiLCJuZXdIdG1sSWRSYXciLCJhcHBsaWVkIiwic2V0X2ZpZWxkX2h0bWxfaWQiLCJsaXZlIiwiY3JlYXRlRWxlbWVudCIsInN0eWxlIiwicG9zaXRpb24iLCJsZWZ0IiwidG9wIiwiYm9keSIsImFwcGVuZENoaWxkIiwidGV4dENvbnRlbnQiLCJfZ2V0X3VzYWdlX2tleSIsImRhdGFzZXQiLCJ1c2FnZV9rZXkiLCJfY291bnRfdXNlZF9pbl9jYW52YXMiLCJrZXkiLCJlc2MiLCJlc2NfYXR0cl92YWx1ZV9mb3Jfc2VsZWN0b3IiLCJfZ2V0X3BhbGV0dGVfbGltaXRfZm9yX2tleSIsImNhbmRpZGF0ZXMiLCJtYXAiLCJCb29sZWFuIiwicGVsIiwidXNhZ2VudW1iZXIiLCJJbmZpbml0eSIsIl90YWxseV91c2FnZV9pbl9zdWJ0cmVlIiwicm9vdF9lbCIsInRhbGx5IiwiX3ByZWZsaWdodF91c2FnZV9mb3JfY2xvbmUiLCJjbG9uZSIsInN0cmF0ZWd5Iiwib2ZmZW5kZXJzIiwiZW50cmllcyIsImFkZENvdW50IiwibGltaXQiLCJ1c2VkIiwicmVtYWluaW5nIiwidG9SZW1vdmUiLCJzbGljZSIsIk1hdGgiLCJtYXgiLCJyZSIsInN0aWxsQmFkIiwic29tZSIsIm5vbmNlX2xvYWQiLCJwYXlsb2FkIiwiYWN0aW9uIiwibG9hZF9hY3Rpb24iLCJub25jZSIsImZvcm1fbmFtZSIsInJlc3AiLCJKU09OIiwicGFyc2UiLCJzdWNjZXNzIiwiZW5naW5lIiwiYWR2YW5jZWRfZm9ybSIsImNvbnRlbnRfZm9ybSIsImFmIiwiY2YiLCJ0YV9mb3JtIiwidGFfY29udGVudCIsInZhbHVlIiwiYWR2X21vZGVfc3JjIiwic2V0dGluZ3MiLCJzIiwiYmZiX29wdGlvbnMiLCJhZHZhbmNlZF9tb2RlX3NvdXJjZSIsInNhdmVfc291cmNlIiwibG9hZGVkX2RhdGEiLCJzdHJ1Y3R1cmUiLCJXUEJDX0JGQl9TZXR0aW5nc19FZmZlY3RzIiwicmVhcHBseV9hZnRlcl9jYW52YXMiLCJfZV9meCIsIl9lX2Z4MiIsImpRdWVyeSIsInBhcmVudHMiLCJ3cGJjX2FkbWluX3Nob3dfbWVzc2FnZSIsIl9fd3BiY19iZmJfYXV0b19vcGVuX3RlbXBsYXRlX2RvbmUiLCJocmVmIiwibG9jYXRpb24iLCJyYXdfdmFsdWUiLCJ1IiwiVVJMIiwic2VhcmNoUGFyYW1zIiwiX2UwIiwibWF0Y2giLCJkZWNvZGVVUklDb21wb25lbnQiLCJfZTEiLCJzZWFyY2hfa2V5Iiwic2VwIiwidGVtcGxhdGVfc2VhcmNoX29yX3NlcCIsInVybFNlcCIsInRlbXBsYXRlX3NlYXJjaF9vcl9zZXBfdXJsIiwiZXNjU2VwIiwiZXNjVXJsU2VwIiwiUmVnRXhwIiwiX2Vfc2VwIiwicmVhZHkiLCJfd2FpdF9mb3JfYXBwbHlfdGVtcGxhdGVfc2VhcmNoX2ZuIiwid3BiY19iZmJfX21lbnVfZm9ybXNfX2FwcGx5X3RlbXBsYXRlX3NlYXJjaCIsImF1dG9fc2VsZWN0X2ZpcnN0X3JlYWwiLCJfZTMiLCJ0aW1lb3V0X21zIiwicGFyc2VJbnQiLCJpc19yZWFkeSIsInQiLCJNb2R1bGVfQ2xhc3MiLCJvcHRpb25zIiwibW9kIiwiaW5pdCIsImRlc3Ryb3kiLCJkaXNjb25uZWN0IiwicmVtb3ZlRXZlbnRMaXN0ZW5lciIsImRlc3Ryb3lBbGwiLCJpbnNwZWN0b3IiLCJpbml0X3NvcnRhYmxlIiwiY29udGFpbmVyIiwib25fYWRkX2NhbGxiYWNrIiwiaGFuZGxlX29uX2FkZCIsImJpbmQiLCJvbkFkZCIsImV2dCIsIml0ZW0iLCJ0byIsIm5lc3RpbmdfbGV2ZWwiLCJnZXRfbmVzdGluZ19sZXZlbCIsImFsZXJ0IiwiaW5pdF9hbGxfbmVzdGVkX3NvcnRhYmxlcyIsImFkZF9vdmVybGF5X3Rvb2xiYXIiLCJyb3ciLCJzZXRfZXF1YWxfYmFzZXMiLCJzZWxlY3RfZmllbGQiLCJzY3JvbGxJbnRvVmlldyIsImlzX2Zyb21fcGFsZXR0ZSIsImluY2x1ZGVzIiwicGFsZXR0ZUlkIiwiZmllbGRfZGF0YSIsImdldF9hbGxfZGF0YV9hdHRyaWJ1dGVzIiwidWlkIiwiZ2F0ZV9vcl9hbGVydCIsImxhYmVsIiwicmVidWlsdCIsImJ1aWxkX2ZpZWxkIiwic2VsZWN0b3IiLCJkcmFnZ2FibGUiLCJzY29wZWRTZWxlY3RvciIsInNwbGl0IiwiZHJhZ2dhYmxlcyIsImJlZm9yZSIsImlzSW50ZWdlciIsIm5ld0luZGV4IiwiZGVjb3JhdGVfZmllbGQiLCJGSUVMRF9BREQiLCJGaWVsZENsYXNzIiwib25fZmllbGRfZHJvcCIsImVyciIsInNlY3Rpb25fZWwiLCJsZXZlbCIsInBhcmVudCIsIm91dGVyIiwiZGVzaXJlZElkUmF3IiwiYmFzZSIsInJhbmRvbSIsInRvU3RyaW5nIiwiZGVzaXJlZElkIiwic2FuaXRpemVfaHRtbF9pZCIsInVzYWdlS2V5IiwiZW5zdXJlX3VuaXF1ZV9maWVsZF9pZCIsImRlc2lyZWROYW1lIiwic2FuaXRpemVfaHRtbF9uYW1lIiwiZW5zdXJlX3VuaXF1ZV9maWVsZF9uYW1lIiwiaXNfdXNhZ2Vfb2siLCJfZ2VuZXJhdGVfdWlkIiwiX2Rpc2NhcmRVaWQiLCJzYWZlRGF0YSIsInNldF9kYXRhX2F0dHJpYnV0ZXMiLCJtaW5fcmF3IiwibWluX3dpZHRoIiwibWluV2lkdGgiLCJpbm5lckhUTUwiLCJyZW5kZXJfZmllbGRfaW5uZXJfaHRtbCIsImhhc0V4cGxpY2l0TGFiZWwiLCJSIiwicmVuZGVyIiwiY3R4IiwibW9kZSIsImJ1aWxkZXIiLCJ0cGwiLCJ3cCIsInRlbXBsYXRlIiwic2FuaXQiLCJvbmNlIiwiaHlkcmF0ZSIsImFmdGVyX3JlbmRlciIsImVycjIiLCJtb3ZlX2l0ZW0iLCJkaXJlY3Rpb24iLCJzaWJsaW5ncyIsImNoaWxkIiwiY3VycmVudF9pbmRleCIsIm5ld19pbmRleCIsInJlZmVyZW5jZV9ub2RlIiwibmV4dFNpYmxpbmciLCJzZXRfc2VjdGlvbl9jb2x1bW5zIiwibmV3X2NvdW50X3JhdyIsIm9sZF9jb2xzIiwiY3VycmVudCIsIm1pbl9jIiwibWF4X2MiLCJtaW4iLCJmbGV4QmFzaXMiLCJTVFJVQ1RVUkVfQ0hBTkdFIiwic2VjdGlvbiIsImNvdW50IiwiY29sc19ub3ciLCJsYXN0IiwicHJldiIsImNvbXB1dGVkIiwiY29tcHV0ZV9lZmZlY3RpdmVfYmFzZXNfZnJvbV9yb3ciLCJhcHBseV9iYXNlc190b19yb3ciLCJiYXNlcyIsInNldF9wcmV2aWV3X21vZGUiLCJlbmFibGVkIiwicmVidWlsZCIsInJlaW5pdCIsImdldF9zdHJ1Y3R1cmUiLCJkZWZlcklmVHlwaW5nIiwiUFJFVklFV19NT0RFX0NIQU5HRSIsIl8iLCJyZWZyZXNoX2NhbnZhcyIsIl9fcmVmcmVzaGluZ19jYW52YXMiLCJoYXJkIiwicmVzdG9yZV9zZWxlY3Rpb24iLCJyZXN0b3JlX3Njcm9sbCIsInNpbGVudF9pbnNwZWN0b3IiLCJldnMiLCJFVl9CRUZPUkUiLCJDQU5WQVNfUkVGUkVTSCIsIkVWX0FGVEVSIiwiQ0FOVkFTX1JFRlJFU0hFRCIsImluX3ByZXZpZXciLCJjYW52YXMiLCJfY2FudmFzX3Jvb3QiLCJzY190b3AiLCJzY3JvbGxUb3AiLCJzZWxfZWwiLCJzZWxfaWQiLCJnZXRfc2VsZWN0ZWRfZmllbGQiLCJnZXRBdHRyaWJ1dGUiLCJwcmV2aWV3IiwicmVuZGVyX3ByZXZpZXdfYWxsIiwiZm9yY2UiLCJzZWxlY3RfYnlfZGF0YV9pZCIsInNpbGVudCIsIl9pbnNwZWN0b3JfYnJpZGdlIiwic3luY19mcm9tX3NlbGVjdGVkIiwicm9vdCIsImR1cGxpY2F0ZV9pdGVtIiwiX2R1cGxpY2F0ZV9maWVsZCIsIl9kdXBsaWNhdGVfc2VjdGlvbiIsInRvQnVpbGQiLCJodG1sX2lkIiwiY29weSIsImhhc0F0dHJpYnV0ZSIsInBhcmVudE5vZGUiLCJjbG9uZU5vZGUiLCJjbGVhckRyYWdGbGFncyIsInByZSIsIm8iLCJwYWdlc19zZWN0aW9ucyIsIl9yZXRhZ191aWRzX2luX3N1YnRyZWUiLCJfZGVkdXBlX3N1YnRyZWVfc3RyaWN0IiwiaW5pdF9zZWN0aW9uX3NvcnRhYmxlIiwiX2luaXRfcmVzaXplcnNfZm9yX3NlY3Rpb24iLCJlZmYiLCJwcmVmaXgiLCJXUEJDX0JGQiIsImJvb3RzdHJhcCIsImIiLCJ3cGJjX2JmYiIsIndwYmNfYmZiX2FwaSIsIl9yZXNvbHZlUmVhZHkiLCJnZXRfc2VsZWN0aW9uX2VsIiwiZ2V0X3NlbGVjdGlvbl91aWQiLCJjbGVhciIsInNlbGVjdF9ieV91aWQiLCJsb2FkX3N0cnVjdHVyZSIsIm9uIiwiZXZlbnRfbmFtZSIsIm9mZiIsImdldF9idWlsZGVyIiwiZ2V0X2J1aWxkZXJfYXN5bmMiLCJ0aGVuIiwid2l0aF9idWlsZGVyIiwiZm4iLCJpbml0QnVpbGRlcldoZW5SZWFkeSIsInN0YXJ0IiwiYm9vdF9vcHRzIiwid3BiY19iZmJfYm9vdHN0cmFwX29wdHMiLCIkIiwiS0VFUF9DTElDS19TRUwiLCJyZXNldEluc3BlY3RvclVJIiwiJGFsbCIsInJlbW92ZUNsYXNzIiwiZWFjaCIsIiRwYWwiLCJmaW5kIiwicHJvcCIsImFkZENsYXNzIiwiYXR0ciIsInJlbW92ZUF0dHIiLCJoYW5kbGVDbGVhclNlbGVjdGlvbiIsInNyYyIsIkVWIiwiQ0xFQVJfU0VMRUNUSU9OIiwiJHQiLCJnZXRTZWxlY3Rpb24iLCJvcmlnaW5hbEV2ZW50Il0sInNvdXJjZXMiOlsiaW5jbHVkZXMvcGFnZS1mb3JtLWJ1aWxkZXIvX3NyYy9iZmItYnVpbGRlci5qcyJdLCJzb3VyY2VzQ29udGVudCI6WyIvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuLy8gPT0gRmlsZSAgL2luY2x1ZGVzL3BhZ2UtZm9ybS1idWlsZGVyL19vdXQvYmZiLWJ1aWxkZXIuanMgPT0gVGltZSBwb2ludDogMjAyNS0wOS0wNiAxNDowOFxyXG4vLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuXHJcbi8qKlxyXG4gKiBEaXNwYXRjaCBhIERPTSBldmVudCBzYWZlbHkuXHJcbiAqXHJcbiAqIEBwYXJhbSB7c3RyaW5nfSBuYW1lXHJcbiAqIEBwYXJhbSB7T2JqZWN0fSBkZXRhaWxcclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYmZiX19kaXNwYXRjaF9ldmVudF9zYWZlKG5hbWUsIGRldGFpbCkge1xyXG5cdHRyeSB7XHJcblx0XHRpZiAoIHR5cGVvZiB3aW5kb3cuQ3VzdG9tRXZlbnQgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdGRvY3VtZW50LmRpc3BhdGNoRXZlbnQoIG5ldyBDdXN0b21FdmVudCggbmFtZSwgeyBkZXRhaWw6IGRldGFpbCB8fCB7fSB9ICkgKTtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cdH0gY2F0Y2ggKCBfZSApIHt9XHJcblxyXG5cdHRyeSB7XHJcblx0XHRjb25zdCBldiA9IGRvY3VtZW50LmNyZWF0ZUV2ZW50KCAnQ3VzdG9tRXZlbnQnICk7XHJcblx0XHRldi5pbml0Q3VzdG9tRXZlbnQoIG5hbWUsIHRydWUsIHRydWUsIGRldGFpbCB8fCB7fSApO1xyXG5cdFx0ZG9jdW1lbnQuZGlzcGF0Y2hFdmVudCggZXYgKTtcclxuXHR9IGNhdGNoICggX2UyICkge31cclxufVxyXG5cclxuLyoqXHJcbiAqIFF1aWNrLCBjb3B5LXBhc3RlIGNvbnNvbGUgc25pcHBldHMgeW91IGNhbiB1c2Ugb24gdGhlIEJ1aWxkZXIgcGFnZSB0byBleGVyY2lzZSBldmVyeSByZWZyZXNoIHBhdGguXHJcblxyXG5cdFNpbXBsZSAtIEZ1bGwgcmVidWlsZCArIHJlaW5pdCAoREVGQVVMVFMpLiBVc2UgdGhpcyB3aGVuIG1hcmt1cC9yZW5kZXJlcnMgY2hhbmdlLlxyXG5cdHdwYmNfYmZiLnJlZnJlc2hfY2FudmFzKCk7XHJcblxyXG5cclxuXHRHZXQgdGhlIGJ1aWxkZXJcclxuXHQvLyBBbHdheXMgZG8gdGhpcyBmaXJzdDpcclxuXHR3cGJjX2JmYl9hcGkucmVhZHkudGhlbihiID0+IHsgd2luZG93Ll9fQiA9IGI7IGNvbnNvbGUubG9nKCdCRkIgcmVhZHknLCBiKTsgfSk7XHJcblxyXG5cclxuXHROb3cgeW91IGNhbiBjYWxsIF9fQi5yZWZyZXNoX2NhbnZhcyguLi4pIGRpcmVjdGx5LlxyXG5cclxuXHRIYXJkIHJlZnJlc2ggKGRlZmF1bHQpXHJcblx0Ly8gRnVsbCByZWJ1aWxkICsgcmVpbml0IChERUZBVUxUUykuIFVzZSB0aGlzIHdoZW4gbWFya3VwL3JlbmRlcmVycyBjaGFuZ2UuXHJcblx0X19CLnJlZnJlc2hfY2FudmFzKCk7XHJcblx0Ly8gU2FtZSwgYnV0IGV4cGxpY2l0OlxyXG5cdF9fQi5yZWZyZXNoX2NhbnZhcyh7IGhhcmQ6dHJ1ZSwgcmVidWlsZDp0cnVlLCByZWluaXQ6dHJ1ZSwgc291cmNlOidjb25zb2xlJyB9KTtcclxuXHJcblx0SGFyZCByZWZyZXNoIFdJVEhPVVQgcmVidWlsZFxyXG5cdC8vIFJlLXJlbmRlciBhbGwgZmllbGRzIGluIHBsYWNlLCB0aGVuIGh5ZHJhdGUgcGFja3MuIEZhc3RlciB3aGVuIHN0cnVjdHVyZSBkaWRu4oCZdCBjaGFuZ2UuXHJcblx0X19CLnJlZnJlc2hfY2FudmFzKHsgaGFyZDp0cnVlLCByZWJ1aWxkOmZhbHNlLCBzb3VyY2U6J2NvbnNvbGUnIH0pO1xyXG5cclxuXHRIYXJkIHJlZnJlc2ggYnV0IHNraXAgZmllbGQgcmVpbml0XHJcblx0Ly8gSWYgeW91IGtub3cgcGFja3MgZG9u4oCZdCBuZWVkIG9uX2ZpZWxkX2Ryb3AgcmUtd2lyaW5nOlxyXG5cdF9fQi5yZWZyZXNoX2NhbnZhcyh7IGhhcmQ6dHJ1ZSwgcmVidWlsZDp0cnVlLCByZWluaXQ6ZmFsc2UsIHNvdXJjZTonY29uc29sZScgfSk7XHJcblxyXG5cdFNvZnQgcmVmcmVzaCAob25seSBzZWxlY3RlZCBmaWVsZClcclxuXHQvLyAxKSBTZWxlY3QgYSBmaWVsZCAoZmlyc3QgZm91bmQpIHNvIHNvZnQgcmVmcmVzaCBoYXMgYSB0YXJnZXQ6XHJcblx0X19CLnNlbGVjdF9maWVsZChkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcud3BiY19iZmJfX2ZpZWxkJyksIHsgc2Nyb2xsSW50b1ZpZXc6ZmFsc2UgfSk7XHJcblxyXG5cdC8vIDIpIFJlLXJlbmRlciBqdXN0IHRoYXQgZmllbGQ6XHJcblx0X19CLnJlZnJlc2hfY2FudmFzKHsgaGFyZDpmYWxzZSwgc291cmNlOidjb25zb2xlJyB9KTtcclxuXHJcblx0UmVzdG9yZSBiZWhhdmlvciB0b2dnbGVzXHJcblx0Ly8gRG9u4oCZdCByZXN0b3JlIHNlbGVjdGlvbi9zY3JvbGwgYWZ0ZXIgcmVmcmVzaDpcclxuXHRfX0IucmVmcmVzaF9jYW52YXMoeyByZXN0b3JlX3NlbGVjdGlvbjpmYWxzZSwgcmVzdG9yZV9zY3JvbGw6ZmFsc2UsIHNvdXJjZTonY29uc29sZScgfSk7XHJcblxyXG5cdEF2b2lkIGluc3BlY3RvciDihpQgY2FudmFzIOKAnGVjaG/igJ1cclxuXHQvLyBVc2Ugd2hlbiBjYWxsaW5nIGZyb20gSW5zcGVjdG9yLWxpa2UgY29kZSB0byBwcmV2ZW50IHBpbmctcG9uZzpcclxuXHRfX0IucmVmcmVzaF9jYW52YXMoeyBoYXJkOnRydWUsIHJlYnVpbGQ6dHJ1ZSwgcmVpbml0OnRydWUsIHNpbGVudF9pbnNwZWN0b3I6dHJ1ZSwgc291cmNlOidjb25zb2xlJyB9KTtcclxuXHJcblx0UHJldmlldyBtb2RlIGd1YXJkIChqdXN0IHRvIHZlcmlmeSBiZWhhdmlvcilcclxuXHQvLyBUdXJuIHByZXZpZXcgT0ZGIGFuZCB0cnkgYSByZWZyZXNoIChubyByZS1yZW5kZXJpbmcgd2lsbCBoYXBwZW4pOlxyXG5cdF9fQi5zZXRfcHJldmlld19tb2RlKGZhbHNlLCB7IHJlYnVpbGQ6ZmFsc2UgfSk7XHJcblx0X19CLnJlZnJlc2hfY2FudmFzKHsgaGFyZDp0cnVlLCBzb3VyY2U6J2NvbnNvbGUnIH0pO1xyXG5cclxuXHQvLyBUdXJuIHByZXZpZXcgT04gYWdhaW4gYW5kIHJlYnVpbGQ6XHJcblx0X19CLnNldF9wcmV2aWV3X21vZGUodHJ1ZSwgeyByZWJ1aWxkOnRydWUsIHJlaW5pdDp0cnVlLCBzb3VyY2U6J2NvbnNvbGUnIH0pO1xyXG5cclxuXHRXYXRjaCBldmVudHMgKGJlZm9yZS9hZnRlcilcclxuXHR3cGJjX2JmYl9hcGkucmVhZHkudGhlbihiID0+IHtcclxuXHQgIGNvbnN0IEVWID0gKHdpbmRvdy5XUEJDX0JGQl9Db3JlICYmIFdQQkNfQkZCX0NvcmUuV1BCQ19CRkJfRXZlbnRzKSB8fCB7fTtcclxuXHQgIGIuYnVzLm9uKEVWLkNBTlZBU19SRUZSRVNIIHx8ICd3cGJjOmJmYjpjYW52YXMtcmVmcmVzaCcsICAgcCA9PiBjb25zb2xlLmxvZygnQkVGT1JFJywgcCkpO1xyXG5cdCAgYi5idXMub24oRVYuQ0FOVkFTX1JFRlJFU0hFRCB8fCAnd3BiYzpiZmI6Y2FudmFzLXJlZnJlc2hlZCcsIHAgPT4gY29uc29sZS5sb2coJ0FGVEVSICcsIHApKTtcclxuXHR9KTtcclxuXHJcblx0U2FuaXR5IGNoZWNrcyB3aGlsZSB0ZXN0aW5nXHJcblx0Ly8gSXMgYSByZWZyZXNoIGFscmVhZHkgaW4gcHJvZ3Jlc3M/IChyZWVudHJhbmN5IGd1YXJkKVxyXG5cdF9fQi5fX3JlZnJlc2hpbmdfY2FudmFzXHJcblxyXG5cdC8vIFNlZSB3aGF04oCZcyBjdXJyZW50bHkgc2VsZWN0ZWQgKGZvciBzb2Z0IHJlZnJlc2gpOlxyXG5cdF9fQi5nZXRfc2VsZWN0ZWRfZmllbGQ/LigpXHJcblxyXG5cdC8vIE1hbnVhbGx5IHNlbGVjdCBieSBkYXRhLWlkICh0byB0ZXN0IHNlbGVjdGlvbiByZXN0b3JlKTpcclxuXHRjb25zdCBpZCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy53cGJjX2JmYl9fZmllbGQnKT8uZGF0YXNldD8uaWQ7XHJcblx0X19CLnNlbGVjdF9ieV9kYXRhX2lkPy4oaWQsIHsgc2lsZW50OnRydWUgfSk7XHJcbiAqXHJcbiAqL1xyXG4oZnVuY3Rpb24gKHcpIHtcclxuXHQndXNlIHN0cmljdCc7XHJcblxyXG5cdGNvbnN0IHtcclxuXHRcdFx0ICBXUEJDX0JGQl9TYW5pdGl6ZSxcclxuXHRcdFx0ICBXUEJDX0JGQl9JZFNlcnZpY2UsXHJcblx0XHRcdCAgV1BCQ19CRkJfTGF5b3V0U2VydmljZSxcclxuXHRcdFx0ICBXUEJDX0JGQl9Vc2FnZUxpbWl0U2VydmljZSxcclxuXHRcdFx0ICBXUEJDX0JGQl9FdmVudHMsXHJcblx0XHRcdCAgV1BCQ19CRkJfRXZlbnRCdXMsXHJcblx0XHRcdCAgV1BCQ19CRkJfU29ydGFibGVNYW5hZ2VyLFxyXG5cdFx0XHQgIC8vIFdQQkNfQkZCX0RPTSxcclxuXHRcdFx0ICBXUEJDX0Zvcm1fQnVpbGRlcl9IZWxwZXIsXHJcblx0XHRcdCAgV1BCQ19CRkJfRmllbGRfUmVuZGVyZXJfUmVnaXN0cnlcclxuXHRcdCAgfSA9IHcuV1BCQ19CRkJfQ29yZTtcclxuXHJcblx0Ly8gTk9URTogVUkgaXMgbm93IHVuZGVyIFdQQkNfQkZCX0NvcmUuVUkuXHJcblx0Y29uc3Qge1xyXG5cdFx0XHQgIFdQQkNfQkZCX01vZHVsZSxcclxuXHRcdFx0ICBXUEJDX0JGQl9PdmVybGF5LFxyXG5cdFx0XHQgIC8vIFdQQkNfQkZCX0xheW91dF9DaGlwcyxcclxuXHRcdFx0ICBXUEJDX0JGQl9TZWxlY3Rpb25fQ29udHJvbGxlcixcclxuXHRcdFx0ICBXUEJDX0JGQl9JbnNwZWN0b3JfQnJpZGdlLFxyXG5cdFx0XHQgIFdQQkNfQkZCX0tleWJvYXJkX0NvbnRyb2xsZXIsXHJcblx0XHRcdCAgV1BCQ19CRkJfUmVzaXplX0NvbnRyb2xsZXIsXHJcblx0XHRcdCAgV1BCQ19CRkJfUGFnZXNfU2VjdGlvbnMsXHJcblx0XHRcdCAgV1BCQ19CRkJfU3RydWN0dXJlX0lPLFxyXG5cdFx0XHQgIFdQQkNfQkZCX01pbl9XaWR0aF9HdWFyZFxyXG5cdFx0ICB9ID0gdy5XUEJDX0JGQl9Db3JlLlVJO1xyXG5cclxuXHJcblxyXG5cclxuXHRmdW5jdGlvbiB3cGJjX2JmYl9fcG9zdF9hamF4X3Byb21pc2UodXJsLCBkYXRhKSB7XHJcblx0XHRyZXR1cm4gbmV3IFByb21pc2UoIGZ1bmN0aW9uIChyZXNvbHZlKSB7XHJcblx0XHRcdGNvbnN0IHhociA9IG5ldyBYTUxIdHRwUmVxdWVzdCgpO1xyXG5cdFx0XHR4aHIub3BlbiggJ1BPU1QnLCB1cmwsIHRydWUgKTtcclxuXHRcdFx0eGhyLnNldFJlcXVlc3RIZWFkZXIoICdDb250ZW50LVR5cGUnLCAnYXBwbGljYXRpb24veC13d3ctZm9ybS11cmxlbmNvZGVkOyBjaGFyc2V0PVVURi04JyApO1xyXG5cclxuXHRcdFx0eGhyLm9ucmVhZHlzdGF0ZWNoYW5nZSA9IGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0XHRpZiAoIHhoci5yZWFkeVN0YXRlICE9PSA0ICkge1xyXG5cdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0XHRyZXNvbHZlKCB7XHJcblx0XHRcdFx0XHRcdFx0IHN0YXR1czogeGhyLnN0YXR1cyxcclxuXHRcdFx0XHRcdFx0XHQgdGV4dCAgOiB4aHIucmVzcG9uc2VUZXh0XHJcblx0XHRcdFx0XHRcdCB9ICk7XHJcblx0XHRcdH07XHJcblxyXG5cdFx0XHRjb25zdCBwYWlycyA9IFtdO1xyXG5cdFx0XHRmb3IgKCBjb25zdCBrIGluIGRhdGEgKSB7XHJcblx0XHRcdFx0aWYgKCAhIE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbCggZGF0YSwgayApICkge1xyXG5cdFx0XHRcdFx0Y29udGludWU7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdHBhaXJzLnB1c2goIGVuY29kZVVSSUNvbXBvbmVudCggayApICsgJz0nICsgZW5jb2RlVVJJQ29tcG9uZW50KCBkYXRhW2tdICkgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHR4aHIuc2VuZCggcGFpcnMuam9pbiggJyYnICkgKTtcclxuXHRcdH0gKTtcclxuXHR9XHJcblxyXG4gXHRjbGFzcyBXUEJDX0Zvcm1fQnVpbGRlciB7XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBDb25zdHJ1Y3RvciBmb3IgQm9va2luZyBGb3JtIEJ1aWxkZXIgY2xhc3MuXHJcblx0XHQgKiBJbml0aWFsaXplcyBVSSBlbGVtZW50cywgU29ydGFibGVKUywgYW5kIGV2ZW50IGxpc3RlbmVycy5cclxuXHRcdCAqL1xyXG5cdFx0Y29uc3RydWN0b3IoIG9wdHMgPSB7fSApIHtcclxuXHRcdFx0Ly8gQWxsb3cgREkvb3ZlcnJpZGVzIHZpYSBvcHRzIHdoaWxlIGtlZXBpbmcgZGVmYXVsdHMuXHJcblx0XHRcdC8vIEJhY2stY29tcGF0OiBhY2NlcHQgZWl0aGVyIGEgc2luZ2xlIFVMIHZpYSBvcHRzLnBhbGV0dGVfdWwgb3IgYW4gYXJyYXkgdmlhIG9wdHMucGFsZXR0ZV91bHMuXHJcblx0XHRcdGNvbnN0IHByb3ZpZGVkUGFsZXR0ZXMgPSBBcnJheS5pc0FycmF5KCBvcHRzLnBhbGV0dGVfdWxzICkgPyBvcHRzLnBhbGV0dGVfdWxzIDogKG9wdHMucGFsZXR0ZV91bCA/IFsgb3B0cy5wYWxldHRlX3VsIF0gOiBbXSk7XHJcblx0XHRcdHRoaXMucGFsZXR0ZV91bHMgPSBwcm92aWRlZFBhbGV0dGVzLmxlbmd0aCA/IHByb3ZpZGVkUGFsZXR0ZXMgOiBBcnJheS5mcm9tKCBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCAnLndwYmNfYmZiX19wYW5lbF9maWVsZF90eXBlc19fdWwnICkgKTtcclxuXHJcblx0XHRcdHRoaXMucGFnZXNfY29udGFpbmVyICAgICA9IG9wdHMucGFnZXNfY29udGFpbmVyIHx8IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCAnd3BiY19iZmJfX3BhZ2VzX2NvbnRhaW5lcicgKTtcclxuXHRcdFx0aWYgKCAhIHRoaXMucGFnZXNfY29udGFpbmVyICkge1xyXG5cdFx0XHRcdHRocm93IG5ldyBFcnJvciggJ1dQQkM6IHBhZ2VzIGNvbnRhaW5lciBub3QgZm91bmQuJyApO1xyXG5cdFx0XHR9XHJcblx0XHRcdHRoaXMucGFnZV9jb3VudGVyICAgICA9IDA7XHJcblx0XHRcdHRoaXMuc2VjdGlvbl9jb3VudGVyICA9IDA7XHJcblx0XHRcdHRoaXMubWF4X25lc3RlZF92YWx1ZSA9IE51bWJlci5pc0Zpbml0ZSggK29wdHMubWF4X25lc3RlZF92YWx1ZSApID8gK29wdHMubWF4X25lc3RlZF92YWx1ZSA6IDU7XHJcblx0XHRcdHRoaXMucHJldmlld19tb2RlICAgICA9ICggb3B0cy5wcmV2aWV3X21vZGUgIT09IHVuZGVmaW5lZCApID8gISFvcHRzLnByZXZpZXdfbW9kZSA6IHRydWU7XHJcblx0XHRcdHRoaXMuY29sX2dhcF9wZXJjZW50ICA9IE51bWJlci5pc0Zpbml0ZSggK29wdHMuY29sX2dhcF9wZXJjZW50ICkgPyArb3B0cy5jb2xfZ2FwX3BlcmNlbnQgOiAzOyAvLyAlIGdhcCBiZXR3ZWVuIGNvbHVtbnMgZm9yIGxheW91dCBtYXRoLlxyXG5cdFx0XHR0aGlzLl91aWRfY291bnRlciAgICAgPSAwO1xyXG5cclxuXHRcdFx0Ly8gU2VydmljZSBpbnN0YW5jZXMuXHJcblx0XHRcdHRoaXMuaWQgICAgICAgID0gbmV3IFdQQkNfQkZCX0lkU2VydmljZSggdGhpcy5wYWdlc19jb250YWluZXIgKTtcclxuXHRcdFx0dGhpcy5sYXlvdXQgICAgPSBuZXcgV1BCQ19CRkJfTGF5b3V0U2VydmljZSggeyBjb2xfZ2FwX3BlcmNlbnQ6IHRoaXMuY29sX2dhcF9wZXJjZW50IH0gKTtcclxuXHRcdFx0dGhpcy51c2FnZSAgICAgPSBuZXcgV1BCQ19CRkJfVXNhZ2VMaW1pdFNlcnZpY2UoIHRoaXMucGFnZXNfY29udGFpbmVyLCB0aGlzLnBhbGV0dGVfdWxzICk7XHJcblx0XHRcdHRoaXMuYnVzICAgICAgID0gbmV3IFdQQkNfQkZCX0V2ZW50QnVzKCB0aGlzLnBhZ2VzX2NvbnRhaW5lciApO1xyXG5cdFx0XHR0aGlzLl9oYW5kbGVycyA9IFtdO1xyXG5cdFx0XHR0aGlzLnNvcnRhYmxlICA9IG5ldyBXUEJDX0JGQl9Tb3J0YWJsZU1hbmFnZXIoIHRoaXMgKTtcclxuXHJcblx0XHRcdHRoaXMuX21vZHVsZXMgPSBbXTsgICAvKiogQHR5cGUge0FycmF5PFdQQkNfQkZCX01vZHVsZT59ICovXHJcblxyXG5cdFx0XHQvLyBSZWdpc3RlciBtb2R1bGVzLlxyXG5cdFx0XHR0aGlzLnVzZV9tb2R1bGUoIFdQQkNfQkZCX1NlbGVjdGlvbl9Db250cm9sbGVyICk7XHJcblx0XHRcdHRoaXMudXNlX21vZHVsZSggV1BCQ19CRkJfSW5zcGVjdG9yX0JyaWRnZSApO1xyXG5cdFx0XHR0aGlzLnVzZV9tb2R1bGUoIFdQQkNfQkZCX1Jlc2l6ZV9Db250cm9sbGVyICk7XHJcblx0XHRcdHRoaXMudXNlX21vZHVsZSggV1BCQ19CRkJfUGFnZXNfU2VjdGlvbnMgKTtcclxuXHRcdFx0dGhpcy51c2VfbW9kdWxlKCBXUEJDX0JGQl9TdHJ1Y3R1cmVfSU8gKTtcclxuXHRcdFx0dGhpcy51c2VfbW9kdWxlKCBXUEJDX0JGQl9LZXlib2FyZF9Db250cm9sbGVyICk7XHJcblx0XHRcdHRoaXMudXNlX21vZHVsZSggV1BCQ19CRkJfTWluX1dpZHRoX0d1YXJkICk7XHJcblxyXG5cdFx0XHR0aGlzLl9pbml0KCk7XHJcblx0XHRcdHRoaXMuX2JpbmRfZXZlbnRzKCk7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBFbWl0IGEgbmFtZXNwYWNlZCBidWlsZGVyIGV2ZW50IHZpYSB0aGUgRXZlbnRCdXMuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtzdHJpbmd9IHR5cGUgLSBFdmVudCB0eXBlICh1c2UgV1BCQ19CRkJfRXZlbnRzIHdoZW4gcG9zc2libGUpLlxyXG5cdFx0ICogQHBhcmFtIHtPYmplY3R9IFtkZXRhaWw9e31dIC0gUGF5bG9hZCBvYmplY3QuXHJcblx0XHQgKiBAcmV0dXJucyB7dm9pZH1cclxuXHRcdCAqL1xyXG5cdFx0X2VtaXRfY29uc3QodHlwZSwgZGV0YWlsID0ge30pIHtcclxuXHRcdFx0dGhpcy5idXMuZW1pdCggdHlwZSwgZGV0YWlsICk7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBGaW5kIGEgbmVpZ2hib3IgZWxlbWVudCB0aGF0IGNhbiBiZSBzZWxlY3RlZCBhZnRlciByZW1vdmluZyBhIG5vZGUuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gZWwgLSBUaGUgZWxlbWVudCB0aGF0IGlzIGJlaW5nIHJlbW92ZWQuXHJcblx0XHQgKiBAcmV0dXJucyB7SFRNTEVsZW1lbnR8bnVsbH0gTmVpZ2hib3Igb3IgbnVsbC5cclxuXHRcdCAqL1xyXG5cdFx0X2ZpbmRfbmVpZ2hib3Jfc2VsZWN0YWJsZShlbCkge1xyXG5cclxuXHRcdFx0aWYgKCAhIGVsIHx8ICEgZWwucGFyZW50RWxlbWVudCApIHtcclxuXHRcdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Y29uc3QgYWxsID0gQXJyYXkuZnJvbSggZWwucGFyZW50RWxlbWVudC5jaGlsZHJlbiApLmZpbHRlciggbiA9PiAobi5jbGFzc0xpc3Q/LmNvbnRhaW5zKCAnd3BiY19iZmJfX2ZpZWxkJyApIHx8IG4uY2xhc3NMaXN0Py5jb250YWlucyggJ3dwYmNfYmZiX19zZWN0aW9uJyApKSApO1xyXG5cclxuXHRcdFx0Y29uc3QgaSA9IGFsbC5pbmRleE9mKCBlbCApO1xyXG5cdFx0XHRpZiAoIGkgPiAwICkge1xyXG5cdFx0XHRcdHJldHVybiBhbGxbaSAtIDFdO1xyXG5cdFx0XHR9XHJcblx0XHRcdGlmICggaSA+PSAwICYmIGkgKyAxIDwgYWxsLmxlbmd0aCApIHtcclxuXHRcdFx0XHRyZXR1cm4gYWxsW2kgKyAxXTtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gRmFsbGJhY2s6IGFueSBvdGhlciBzZWxlY3RhYmxlIG9uIHRoZSBjdXJyZW50IHBhZ2UsIGJ1dCBORVZFUiBpbnNpZGUgYGVsYCBpdHNlbGYuXHJcblx0XHRcdGNvbnN0IHBhZ2UgPSBlbC5jbG9zZXN0KCAnLndwYmNfYmZiX19wYW5lbC0tcHJldmlldycgKTtcclxuXHRcdFx0aWYgKCBwYWdlICkge1xyXG5cdFx0XHRcdC8vIFByZWZlciBzZWN0aW9ucy9maWVsZHMgdGhhdCBhcmUgc2libGluZ3MgZWxzZXdoZXJlIG9uIHRoZSBwYWdlLlxyXG5cdFx0XHRcdGNvbnN0IGNhbmRpZGF0ZSA9IHBhZ2UucXVlcnlTZWxlY3RvciggJy53cGJjX2JmYl9fc2VjdGlvbiwgLndwYmNfYmZiX19maWVsZCcgKTtcclxuXHRcdFx0XHRpZiAoIGNhbmRpZGF0ZSAmJiAhIGVsLmNvbnRhaW5zKCBjYW5kaWRhdGUgKSApIHtcclxuXHRcdFx0XHRcdHJldHVybiBjYW5kaWRhdGU7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9XHJcblx0XHRcdHJldHVybiBudWxsO1xyXG5cdFx0fVxyXG5cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIEluaXRpYWxpemUgU29ydGFibGVKUyBvbiB0aGUgZmllbGQgcGFsZXR0ZSBhbmQgbG9hZCBpbml0aWFsIGZvcm0gc3RydWN0dXJlLlxyXG5cdFx0ICpcclxuXHRcdCAqIEByZXR1cm5zIHt2b2lkfVxyXG5cdFx0ICovXHJcblx0XHRfaW5pdCgpIHtcclxuXHJcblx0XHRcdGlmICggdHlwZW9mIFNvcnRhYmxlID09PSAndW5kZWZpbmVkJyApIHtcclxuXHRcdFx0XHRjb25zb2xlLmVycm9yKCAnU29ydGFibGVKUyBpcyBub3QgbG9hZGVkIChkcmFnICYgZHJvcCBkaXNhYmxlZCkuJyApO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyA9PT0gSW5pdCBTb3J0YWJsZSBvbiB0aGUgRmllbGQgUGFsZXR0ZS4gPT09XHJcblx0XHRcdGlmICggISB0aGlzLnBhbGV0dGVfdWxzLmxlbmd0aCApIHtcclxuXHRcdFx0XHRjb25zb2xlLndhcm4oICdXUEJDOiBObyBmaWVsZCBwYWxldHRlcyBmb3VuZCAoLndwYmNfYmZiX19wYW5lbF9maWVsZF90eXBlc19fdWwpLicgKTtcclxuXHRcdFx0fSBlbHNlIGlmICggdHlwZW9mIFNvcnRhYmxlID09PSAndW5kZWZpbmVkJyApIHtcclxuXHRcdFx0XHRjb25zb2xlLndhcm4oICdXUEJDOiBTb3J0YWJsZUpTIG5vdCBsb2FkZWQgKHBhbGV0dGUgZHJhZyBkaXNhYmxlZCkuJyApO1xyXG5cdFx0XHR9IGVsc2Uge1xyXG5cdFx0XHRcdHRoaXMucGFsZXR0ZV91bHMuZm9yRWFjaCggKHVsKSA9PiB0aGlzLnNvcnRhYmxlLmVuc3VyZSggdWwsICdwYWxldHRlJyApICk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGNvbnN0IHdhaXRGb3JSZW5kZXJlcnMgPSAoKSA9PiBuZXcgUHJvbWlzZSggKHJlc29sdmUpID0+IHtcclxuXHRcdFx0XHRjb25zdCBoYXNSZWdpc3RyeSA9ICEhKHcuV1BCQ19CRkJfQ29yZSAmJiB3LldQQkNfQkZCX0NvcmUuV1BCQ19CRkJfRmllbGRfUmVuZGVyZXJfUmVnaXN0cnkgJiYgdHlwZW9mIHcuV1BCQ19CRkJfQ29yZS5XUEJDX0JGQl9GaWVsZF9SZW5kZXJlcl9SZWdpc3RyeS5nZXQgPT09ICdmdW5jdGlvbicpO1xyXG5cclxuXHRcdFx0XHRpZiAoIGhhc1JlZ2lzdHJ5ICkge1xyXG5cdFx0XHRcdFx0cmV0dXJuIHJlc29sdmUoKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdFx0Y29uc3Qgc3RhcnRlZCA9IERhdGUubm93KCk7XHJcblx0XHRcdFx0Y29uc3QgaSAgICAgICA9IHNldEludGVydmFsKCAoKSA9PiB7XHJcblx0XHRcdFx0XHRjb25zdCBvayAgICAgICA9ICEhKHcuV1BCQ19CRkJfQ29yZSAmJiB3LldQQkNfQkZCX0NvcmUuV1BCQ19CRkJfRmllbGRfUmVuZGVyZXJfUmVnaXN0cnkgJiYgdHlwZW9mIHcuV1BCQ19CRkJfQ29yZS5XUEJDX0JGQl9GaWVsZF9SZW5kZXJlcl9SZWdpc3RyeS5nZXQgPT09ICdmdW5jdGlvbicpO1xyXG5cdFx0XHRcdFx0Y29uc3QgdGltZWRPdXQgPSAoRGF0ZS5ub3coKSAtIHN0YXJ0ZWQpID4gMzAwMDtcclxuXHRcdFx0XHRcdGlmICggb2sgfHwgdGltZWRPdXQgKSB7XHJcblx0XHRcdFx0XHRcdGNsZWFySW50ZXJ2YWwoIGkgKTtcclxuXHRcdFx0XHRcdFx0aWYgKCAhIG9rICkge1xyXG5cdFx0XHRcdFx0XHRcdGNvbnNvbGUud2FybiggJ1dQQkM6IEZpZWxkIHJlbmRlcmVycyBub3QgZm91bmQsIHVzaW5nIGZhbGxiYWNrIHByZXZpZXcuJyApO1xyXG5cdFx0XHRcdFx0XHR9XHJcblx0XHRcdFx0XHRcdHJlc29sdmUoKTtcclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHR9LCA1MCApO1xyXG5cdFx0XHR9ICk7XHJcblxyXG5cdFx0XHQvLyAxLiBBdXRvICBMb2FkIGZvcm0gIGRlZmluZWQgaW4gd3BiY19iZmJfb3V0cHV0X2FqYXhfYm9vdF9jb25maWcoKSAtPiAyLiBMb2FkIGV4YW1wbGUgIHdwYmNfYmZiX19mb3JtX3N0cnVjdHVyZV9fZ2V0X2V4YW1wbGUoKSAtPiAzLiBCbGFuayAgcGFnZS5cclxuXHRcdFx0Y29uc3Qgc3RhcnRMb2FkID0gYXN5bmMgKCkgPT4ge1xyXG5cdFx0XHRcdGF3YWl0IHdhaXRGb3JSZW5kZXJlcnMoKTtcclxuXHRcdFx0XHRhd2FpdCBuZXcgUHJvbWlzZSggKHIpID0+IHNldFRpbWVvdXQoIHIsIDAgKSApOyAvLyBuZXh0IG1hY3JvdGFzay5cclxuXHJcblx0XHRcdFx0Ly8gMSkgVHJ5IHRvIGF1dG8tbG9hZCBcInN0YW5kYXJkXCIgZnJvbSBEQiAocHVibGlzaGVkKSB2aWEgQUpBWC5cclxuXHRcdFx0XHRjb25zdCBsb2FkZWQgPSBhd2FpdCB0aGlzLl9hdXRvX2xvYWRfaW5pdGlhbF9mb3JtX2Zyb21fYWpheCgpO1xyXG5cclxuXHRcdFx0XHQvLyBBdXRvLW9wZW4gQXBwbHkgVGVtcGxhdGUgbW9kYWwgZnJvbSBVUkwgKGlmIHJlcXVlc3RlZCkuXHJcblx0XHRcdFx0YXdhaXQgdGhpcy5fYXV0b19vcGVuX2FwcGx5X3RlbXBsYXRlX21vZGFsX2Zyb21fdXJsKCk7XHJcblxyXG5cdFx0XHRcdGlmICggbG9hZGVkICkge1xyXG5cdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0Ly8gMikgRmFsbGJhY2sgYmVoYXZpb3IgaWYgQUpBWCBkaWQgbm90IGxvYWQgYW55dGhpbmcuXHJcblx0XHRcdFx0Y29uc3QgY2ZnICAgICAgICAgICA9IHdpbmRvdy5XUEJDX0JGQl9BamF4IHx8IHt9O1xyXG5cdFx0XHRcdGNvbnN0IGZhbGxiYWNrX21vZGUgPSBTdHJpbmcoIGNmZy5pbml0aWFsX2xvYWRfZmFsbGJhY2sgfHwgJ2V4YW1wbGUnICkudG9Mb3dlckNhc2UoKTtcclxuXHJcblx0XHRcdFx0aWYgKCBmYWxsYmFja19tb2RlID09PSAnYmxhbmsnICkge1xyXG5cdFx0XHRcdFx0dGhpcy5hZGRfcGFnZSgpO1xyXG5cclxuXHRcdFx0XHRcdC8vIEF1dG8tb3BlbiBBcHBseSBUZW1wbGF0ZSBtb2RhbCBmcm9tIFVSTCAoaWYgcmVxdWVzdGVkKS5cclxuXHRcdFx0XHRcdGF3YWl0IHRoaXMuX2F1dG9fb3Blbl9hcHBseV90ZW1wbGF0ZV9tb2RhbF9mcm9tX3VybCgpO1xyXG5cclxuXHRcdFx0XHRcdHJldHVybjtcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdC8vIGRlZmF1bHQgZmFsbGJhY2s6IGV4YW1wbGUgc3RydWN0dXJlLlxyXG5cdFx0XHRcdGNvbnN0IGV4YW1wbGVfc3RydWN0dXJlID0gKHR5cGVvZiB3aW5kb3cud3BiY19iZmJfX2Zvcm1fc3RydWN0dXJlX19nZXRfZXhhbXBsZSA9PT0gJ2Z1bmN0aW9uJylcclxuXHRcdFx0XHRcdD8gd2luZG93LndwYmNfYmZiX19mb3JtX3N0cnVjdHVyZV9fZ2V0X2V4YW1wbGUoKVxyXG5cdFx0XHRcdFx0OiBudWxsO1xyXG5cclxuXHRcdFx0XHRpZiAoIEFycmF5LmlzQXJyYXkoIGV4YW1wbGVfc3RydWN0dXJlICkgKSB7XHJcblx0XHRcdFx0XHR0aGlzLmxvYWRfc2F2ZWRfc3RydWN0dXJlKCBleGFtcGxlX3N0cnVjdHVyZSApO1xyXG5cdFx0XHRcdH0gZWxzZSB7XHJcblx0XHRcdFx0XHR0aGlzLmFkZF9wYWdlKCk7XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHQvLyBBdXRvLW9wZW4gQXBwbHkgVGVtcGxhdGUgbW9kYWwgZnJvbSBVUkwgKGlmIHJlcXVlc3RlZCkuXHJcblx0XHRcdFx0YXdhaXQgdGhpcy5fYXV0b19vcGVuX2FwcGx5X3RlbXBsYXRlX21vZGFsX2Zyb21fdXJsKCk7XHJcblx0XHRcdH07XHJcblxyXG5cclxuXHJcblx0XHRcdGlmICggZG9jdW1lbnQucmVhZHlTdGF0ZSA9PT0gJ2xvYWRpbmcnICkge1xyXG5cdFx0XHRcdGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoICdET01Db250ZW50TG9hZGVkJywgc3RhcnRMb2FkICk7XHJcblx0XHRcdH0gZWxzZSB7XHJcblx0XHRcdFx0c3RhcnRMb2FkKCk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdHRoaXMuX3N0YXJ0X3VzYWdlX29ic2VydmVyKCk7XHJcblx0XHRcdHRoaXMuX3N0YXJ0X3BhZ2VzX251bWJlcmluZ19vYnNlcnZlcigpO1xyXG5cclxuXHRcdFx0Ly8gdGhpcy5hZGRfcGFnZSgpOyByZXR1cm47ICAvLyBTdGFuZGFyZCBpbml0aWFsaXppbmcgb25lIHBhZ2UuXHJcblx0XHR9XHJcblxyXG5cdFx0X2dldFJlbmRlcmVyKHR5cGUpIHtcclxuXHRcdFx0Ly8gcmV0dXJuIHcuV1BCQ19CRkJfQ29yZT8uV1BCQ19CRkJfRmllbGRfUmVuZGVyZXJfUmVnaXN0cnk/LmdldD8uKCB0eXBlICk7XHJcblx0XHRcdHJldHVybiBXUEJDX0JGQl9GaWVsZF9SZW5kZXJlcl9SZWdpc3RyeT8uZ2V0Py4odHlwZSk7XHJcblx0XHR9XHJcblxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogT2JzZXJ2ZSBET00gbXV0YXRpb25zIHRoYXQgbWF5IGNoYW5nZSB1c2FnZSBjb3VudHMgYW5kIHJlZnJlc2ggcGFsZXR0ZSBzdGF0ZS5cclxuXHRcdCAqXHJcblx0XHQgKiBAcmV0dXJucyB7dm9pZH1cclxuXHRcdCAqL1xyXG5cdFx0X3N0YXJ0X3VzYWdlX29ic2VydmVyKCkge1xyXG5cdFx0XHRpZiAoIHRoaXMuX3VzYWdlX29ic2VydmVyICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Y29uc3QgcmVmcmVzaCA9IFdQQkNfRm9ybV9CdWlsZGVyX0hlbHBlci5kZWJvdW5jZSggKCkgPT4ge1xyXG5cdFx0XHRcdHRyeSB7XHJcblx0XHRcdFx0XHR0aGlzLnVzYWdlLnVwZGF0ZV9wYWxldHRlX3VpKCk7XHJcblx0XHRcdFx0XHRkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCAnLndwYmNfYmZiX19wYW5lbF9maWVsZF90eXBlc19fdWwnICkuZm9yRWFjaCggKHVsKSA9PiB7XHJcblx0XHRcdFx0XHRcdHRyeSB7XHJcblx0XHRcdFx0XHRcdFx0dGhpcy5fdXNhZ2Vfb2JzZXJ2ZXIub2JzZXJ2ZSggdWwsIHsgY2hpbGRMaXN0OiB0cnVlLCBzdWJ0cmVlOiB0cnVlIH0gKTtcclxuXHRcdFx0XHRcdFx0fSBjYXRjaCggZSApeyBfd3BiYz8uZGV2Py5lcnJvciggJ19zdGFydF91c2FnZV9vYnNlcnZlcicsIGUgKTsgfVxyXG5cdFx0XHRcdFx0fSApO1xyXG5cdFx0XHRcdH0gY2F0Y2ggKGUpIHtcclxuXHRcdFx0XHRcdGNvbnNvbGUud2FybiggJ1VzYWdlIFVJIHVwZGF0ZSBmYWlsZWQuJywgZSApO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fSwgMTAwICk7XHJcblxyXG5cdFx0XHRjb25zdCBjb25maWcgPSB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSwgYXR0cmlidXRlczogdHJ1ZSwgYXR0cmlidXRlRmlsdGVyOiBbICdjbGFzcycsICdkYXRhLXVzYWdlX2tleScgXSB9O1xyXG5cclxuXHRcdFx0dGhpcy5fdXNhZ2Vfb2JzZXJ2ZXIgPSBuZXcgTXV0YXRpb25PYnNlcnZlciggcmVmcmVzaCApO1xyXG5cdFx0XHR0aGlzLl91c2FnZV9vYnNlcnZlci5vYnNlcnZlKCB0aGlzLnBhZ2VzX2NvbnRhaW5lciwgY29uZmlnICk7XHJcblxyXG5cdFx0XHQvLyBPYnNlcnZlIGFsbCBrbm93biBwYWxldHRlczsgYWxzbyBkbyBhIGJyb2FkIHF1ZXJ5IG9uIGVhY2ggcmVmcmVzaCBzbyBsYXRlLWFkZGVkIHBhbGV0dGVzIGFyZSBoYW5kbGVkLlxyXG5cdFx0XHQodGhpcy5wYWxldHRlX3VscyB8fCBbXSkuZm9yRWFjaCggKHVsKSA9PiB7XHJcblx0XHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRcdHRoaXMuX3VzYWdlX29ic2VydmVyLm9ic2VydmUoIHVsLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSB9ICk7XHJcblx0XHRcdFx0fSBjYXRjaCggZSApeyBfd3BiYz8uZGV2Py5lcnJvciggJ19zdGFydF91c2FnZV9vYnNlcnZlcicsIGUgKTsgfVxyXG5cdFx0XHR9ICk7XHJcblxyXG5cclxuXHRcdFx0Ly8gSW5pdGlhbCBzeW5jLlxyXG5cdFx0XHRyZWZyZXNoKCk7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBBZGQgZHJhZ2dpbmcgdmlzdWFsIGZlZWRiYWNrIG9uIGFsbCBjb2x1bW5zLlxyXG5cdFx0ICpcclxuXHRcdCAqIEByZXR1cm5zIHt2b2lkfVxyXG5cdFx0ICovXHJcblx0XHRfYWRkX2RyYWdnaW5nX2NsYXNzKCkge1xyXG5cdFx0XHR0aGlzLnBhZ2VzX2NvbnRhaW5lci5xdWVyeVNlbGVjdG9yQWxsKCAnLndwYmNfYmZiX19jb2x1bW4nICkuZm9yRWFjaCggKCBjb2wgKSA9PiBjb2wuY2xhc3NMaXN0LmFkZCggJ3dwYmNfYmZiX19kcmFnZ2luZycgKSApO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogUmVtb3ZlIGRyYWdnaW5nIHZpc3VhbCBmZWVkYmFjayBvbiBhbGwgY29sdW1ucy5cclxuXHRcdCAqXHJcblx0XHQgKiBAcmV0dXJucyB7dm9pZH1cclxuXHRcdCAqL1xyXG5cdFx0X3JlbW92ZV9kcmFnZ2luZ19jbGFzcygpIHtcclxuXHRcdFx0dGhpcy5wYWdlc19jb250YWluZXIucXVlcnlTZWxlY3RvckFsbCggJy53cGJjX2JmYl9fY29sdW1uJyApLmZvckVhY2goICggY29sICkgPT4gY29sLmNsYXNzTGlzdC5yZW1vdmUoICd3cGJjX2JmYl9fZHJhZ2dpbmcnICkgKTtcclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIEJpbmQgZXZlbnQgaGFuZGxlcnMgZm9yIHNhdmUsIGFkZC1wYWdlLCBhbmQgcHJldmlldyB0b2dnbGUgYnV0dG9ucy5cclxuXHRcdCAqXHJcblx0XHQgKiBAcmV0dXJucyB7dm9pZH1cclxuXHRcdCAqL1xyXG5cdFx0X2JpbmRfZXZlbnRzKCkge1xyXG5cdFx0XHQvLyBTYXZlIGJ1dHRvbiBjbGljay5cclxuXHRcdFx0Ly8gY29uc3Qgc2F2ZV9idG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCggJ3dwYmNfYmZiX19zYXZlX2J0bicgKTtcclxuXHRcdFx0Ly8gaWYgKCBzYXZlX2J0biApIHtcclxuXHRcdFx0Ly8gXHRpZiAoICEgc2F2ZV9idG4uaGFzQXR0cmlidXRlKCAndHlwZScgKSApIHtcclxuXHRcdFx0Ly8gXHRcdHNhdmVfYnRuLnNldEF0dHJpYnV0ZSggJ3R5cGUnLCAnYnV0dG9uJyApO1xyXG5cdFx0XHQvLyBcdH1cclxuXHRcdFx0Ly8gXHR0aGlzLl9vbiggc2F2ZV9idG4sICdjbGljaycsICggZSApID0+IHtcclxuXHRcdFx0Ly8gXHRcdGUucHJldmVudERlZmF1bHQoKTtcclxuXHRcdFx0Ly8gXHRcdGNvbnN0IHN0cnVjdHVyZSA9IHRoaXMuZ2V0X3N0cnVjdHVyZSgpO1xyXG5cdFx0XHQvLyBcdFx0Y29uc29sZS5sb2coIEpTT04uc3RyaW5naWZ5KCBzdHJ1Y3R1cmUsIG51bGwsIDIgKSApOyAvLyBEZXZlbG9wZXIgYWlkLlxyXG5cdFx0XHQvLyBcdFx0dGhpcy5fZW1pdF9jb25zdCggV1BCQ19CRkJfRXZlbnRzLlNUUlVDVFVSRV9DSEFOR0UsIHsgc3RydWN0dXJlIH0gKTtcclxuXHRcdFx0Ly8gXHRcdHRoaXMubG9hZF9zYXZlZF9zdHJ1Y3R1cmUoIHN0cnVjdHVyZSwgeyBkZWZlcklmVHlwaW5nOiBmYWxzZSB9ICk7XHJcblx0XHRcdC8vIFx0fSApO1xyXG5cdFx0XHQvLyB9XHJcblxyXG5cclxuXHRcdFx0Ly8gS2V5Ym9hcmQgaGFuZGxpbmcgbW92ZWQgdG8gV1BCQ19CRkJfS2V5Ym9hcmRfQ29udHJvbGxlci5cclxuXHJcblx0XHRcdC8vIEFkZCBwYWdlIGJ1dHRvbiBjbGljay5cclxuXHRcdFx0Y29uc3QgYWRkX3BhZ2VfYnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoICd3cGJjX2JmYl9fYWRkX3BhZ2VfYnRuJyApO1xyXG5cdFx0XHRpZiAoIGFkZF9wYWdlX2J0biApIHtcclxuXHRcdFx0XHR0aGlzLl9vbiggYWRkX3BhZ2VfYnRuLCAnY2xpY2snLCAoIGUgKSA9PiB7XHJcblx0XHRcdFx0XHRlLnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRcdFx0XHR0aGlzLmFkZF9wYWdlKCk7XHJcblx0XHRcdFx0XHR0aGlzLl9hbm5vdW5jZT8uKCAnUGFnZSBhZGRlZC4nICk7XHJcblx0XHRcdFx0fSApO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyBQcmV2ZW50IGFjY2lkZW50YWwgZHJhZyB3aGlsZSBlZGl0aW5nIGlucHV0cy5cclxuXHRcdFx0dGhpcy5fb24oIHRoaXMucGFnZXNfY29udGFpbmVyLCAnZm9jdXNpbicsIChlKSA9PiB7XHJcblx0XHRcdFx0Y29uc3QgZiA9IGUudGFyZ2V0LmNsb3Nlc3QoICcud3BiY19iZmJfX2ZpZWxkJyApO1xyXG5cdFx0XHRcdGlmICggZiApIHtcclxuXHRcdFx0XHRcdGYuc2V0QXR0cmlidXRlKCAnZGF0YS1kcmFnZ2FibGUnLCAnZmFsc2UnICk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9ICk7XHJcblx0XHRcdHRoaXMuX29uKCB0aGlzLnBhZ2VzX2NvbnRhaW5lciwgJ2ZvY3Vzb3V0JywgKGUpID0+IHtcclxuXHRcdFx0XHRjb25zdCBmID0gZS50YXJnZXQuY2xvc2VzdCggJy53cGJjX2JmYl9fZmllbGQnICk7XHJcblx0XHRcdFx0aWYgKCBmICkge1xyXG5cdFx0XHRcdFx0Zi5yZW1vdmVBdHRyaWJ1dGUoICdkYXRhLWRyYWdnYWJsZScgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdH0gKTtcclxuXHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBSZS1ydW4gZmllbGQgaW5pdGlhbGl6ZXJzIGZvciBldmVyeSBmaWVsZCBpbiB0aGUgY2FudmFzLlxyXG5cdFx0ICogTWFueSByZW5kZXJlcnMgKGUuZy4sIENhbGVuZGFyKSB3aXJlIHRoZW1zZWx2ZXMgaW5zaWRlIG9uX2ZpZWxkX2Ryb3AoKS5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge1wiZHJvcFwifFwibG9hZFwifFwicHJldmlld1wifFwic2F2ZVwifSBjb250ZXh0XHJcblx0XHQgKi9cclxuXHRcdF9yZWluaXRfYWxsX2ZpZWxkcyhjb250ZXh0ID0gJ3ByZXZpZXcnKSB7XHJcblx0XHRcdHRoaXMucGFnZXNfY29udGFpbmVyXHJcblx0XHRcdFx0LnF1ZXJ5U2VsZWN0b3JBbGwoICcud3BiY19iZmJfX3BhbmVsLS1wcmV2aWV3IC53cGJjX2JmYl9fZmllbGQnIClcclxuXHRcdFx0XHQuZm9yRWFjaCggKGZpZWxkX2VsKSA9PiB0aGlzLnRyaWdnZXJfZmllbGRfZHJvcF9jYWxsYmFjayggZmllbGRfZWwsIGNvbnRleHQgKSApO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogUmV0dXJuIG9ubHkgdGhlIGNvbHVtbiBlbGVtZW50cyAoc2tpcCByZXNpemVycykuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gcm93X2VsIC0gUm93IGVsZW1lbnQuXHJcblx0XHQgKiBAcmV0dXJucyB7SFRNTEVsZW1lbnRbXX0gQ29sdW1uIGVsZW1lbnRzLlxyXG5cdFx0ICovXHJcblx0XHRfZ2V0X3Jvd19jb2xzKCByb3dfZWwgKSB7XHJcblx0XHRcdHJldHVybiBBcnJheS5mcm9tKCByb3dfZWwucXVlcnlTZWxlY3RvckFsbCggJzpzY29wZSA+IC53cGJjX2JmYl9fY29sdW1uJyApICk7XHJcblx0XHR9XHJcblxyXG5cdFx0Ly8gLS0gUGFnZSBOdW1iZXJzIENhcmUgLS1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIEdldCBwYWdlIHBhbmVscyBpbiBET00gb3JkZXIgKGRpcmVjdCBjaGlsZHJlbiBvZiBwYWdlc19jb250YWluZXIpLlxyXG5cdFx0ICpcclxuXHRcdCAqIEByZXR1cm5zIHtIVE1MRWxlbWVudFtdfVxyXG5cdFx0ICovXHJcblx0XHRfZ2V0X3BhZ2VzX2luX2RvbV9vcmRlcigpIHtcclxuXHRcdFx0aWYgKCAhIHRoaXMucGFnZXNfY29udGFpbmVyICkge1xyXG5cdFx0XHRcdHJldHVybiBbXTtcclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm4gQXJyYXkuZnJvbShcclxuXHRcdFx0XHR0aGlzLnBhZ2VzX2NvbnRhaW5lci5xdWVyeVNlbGVjdG9yQWxsKCAnOnNjb3BlID4gLndwYmNfYmZiX19wYW5lbC0tcHJldmlldycgKVxyXG5cdFx0XHQpO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogR2V0IHRoZSBwYWdlIG51bWJlciBoZWFkaW5nIGVsZW1lbnQgaW5zaWRlIGEgcGFnZSBwYW5lbC5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBwYWdlX2VsXHJcblx0XHQgKiBAcmV0dXJucyB7SFRNTEVsZW1lbnR8bnVsbH1cclxuXHRcdCAqL1xyXG5cdFx0X2dldF9wYWdlX251bWJlcl9oZWFkaW5nX2VsKHBhZ2VfZWwpIHtcclxuXHRcdFx0aWYgKCAhIHBhZ2VfZWwgfHwgISBwYWdlX2VsLnF1ZXJ5U2VsZWN0b3IgKSB7XHJcblx0XHRcdFx0cmV0dXJuIG51bGw7XHJcblx0XHRcdH1cclxuXHRcdFx0Ly8gSW4gbWFya3VwIHRoaXMgaXM6IDxoMyBjbGFzcz1cIndwYmNfYmZiX19wYWdlX251bWJlclwiPlBhZ2UgMSA8YnV0dG9uPi4uLjwvYnV0dG9uPjwvaDM+XHJcblx0XHRcdHJldHVybiBwYWdlX2VsLnF1ZXJ5U2VsZWN0b3IoICcud3BiY19iZmJfX3BhZ2VfbnVtYmVyJyApO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogVXBkYXRlIG9ubHkgVEVYVCBpbnNpZGUgPGgzIGNsYXNzPVwid3BiY19iZmJfX3BhZ2VfbnVtYmVyXCI+LCBwcmVzZXJ2aW5nIHRoZSBkZWxldGUgYnV0dG9uLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGhlYWRpbmdfZWxcclxuXHRcdCAqIEBwYXJhbSB7bnVtYmVyfSBwYWdlX251bWJlclxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdF9zZXRfcGFnZV9udW1iZXJfaGVhZGluZ190ZXh0KGhlYWRpbmdfZWwsIHBhZ2VfbnVtYmVyKSB7XHJcblxyXG5cdFx0XHRpZiAoICEgaGVhZGluZ19lbCApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIENvbGxlY3QgY3VycmVudCB2aXNpYmxlIHRleHQgZnJvbSBURVhUIG5vZGVzIG9ubHkgKGlnbm9yZSBidXR0b24gdGV4dCkuXHJcblx0XHRcdGNvbnN0IHRleHRfbm9kZXMgPSBBcnJheS5mcm9tKCBoZWFkaW5nX2VsLmNoaWxkTm9kZXMgfHwgW10gKS5maWx0ZXIoIChuKSA9PiBuICYmIG4ubm9kZVR5cGUgPT09IDMgKTtcclxuXHJcblx0XHRcdGxldCByYXcgPSAnJztcclxuXHRcdFx0Zm9yICggbGV0IGkgPSAwOyBpIDwgdGV4dF9ub2Rlcy5sZW5ndGg7IGkrKyApIHtcclxuXHRcdFx0XHRyYXcgKz0gU3RyaW5nKCB0ZXh0X25vZGVzW2ldLm5vZGVWYWx1ZSB8fCAnJyApO1xyXG5cdFx0XHR9XHJcblx0XHRcdHJhdyA9IHJhdy5yZXBsYWNlKCAvXFxzKy9nLCAnICcgKS50cmltKCk7IC8vIFwiUGFnZSAxXCJcclxuXHJcblx0XHRcdGNvbnN0IG4gPSBTdHJpbmcoIHBhZ2VfbnVtYmVyICk7XHJcblxyXG5cdFx0XHQvLyBQcmVzZXJ2ZSBwcmVmaXgvdHJhbnNsYXRpb24sIGp1c3QgcmVwbGFjZSB0aGUgbGFzdCBudW1iZXIgZ3JvdXAuXHJcblx0XHRcdGxldCBuZXh0ID0gJyc7XHJcblx0XHRcdGlmICggcmF3ICYmIC9cXGQrLy50ZXN0KCByYXcgKSApIHtcclxuXHRcdFx0XHRuZXh0ID0gcmF3LnJlcGxhY2UoIC8oXFxkKykoPyEuKlxcZCkvLCBuICk7XHJcblx0XHRcdH0gZWxzZSBpZiAoIHJhdyApIHtcclxuXHRcdFx0XHRuZXh0ID0gcmF3ICsgJyAnICsgbjtcclxuXHRcdFx0fSBlbHNlIHtcclxuXHRcdFx0XHRuZXh0ID0gJ1BhZ2UgJyArIG47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIEFwcGx5IGludG8gdGhlIGZpcnN0IHRleHQgbm9kZTsgY2xlYXIgYW55IGV4dHJhIHRleHQgbm9kZXMuXHJcblx0XHRcdGlmICggdGV4dF9ub2Rlcy5sZW5ndGggPiAwICkge1xyXG5cdFx0XHRcdHRleHRfbm9kZXNbMF0ubm9kZVZhbHVlID0gbmV4dCArICcgJztcclxuXHRcdFx0XHRmb3IgKCBsZXQgayA9IDE7IGsgPCB0ZXh0X25vZGVzLmxlbmd0aDsgaysrICkge1xyXG5cdFx0XHRcdFx0dGV4dF9ub2Rlc1trXS5ub2RlVmFsdWUgPSAnJztcclxuXHRcdFx0XHR9XHJcblx0XHRcdH0gZWxzZSB7XHJcblx0XHRcdFx0Ly8gTm8gdGV4dCBub2RlIGV4aXN0cyAocmFyZSkgLT4gaW5zZXJ0IGJlZm9yZSBmaXJzdCBjaGlsZCAoa2VlcHMgYnV0dG9uKS5cclxuXHRcdFx0XHRoZWFkaW5nX2VsLmluc2VydEJlZm9yZSggZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUoIG5leHQgKyAnICcgKSwgaGVhZGluZ19lbC5maXJzdENoaWxkICk7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIFJlbnVtYmVyIGFsbCBwYWdlcyBpbiB0aGUgY2FudmFzIGJ5IERPTSBvcmRlci5cclxuXHRcdCAqIC0gVXBkYXRlcyBkYXRhLXBhZ2VfbnVtYmVyIChkaXNwbGF5IG9yZGVyKVxyXG5cdFx0ICogLSBVcGRhdGVzIGRhdGEtcGFnZSAgICAgICAgKGxlZ2FjeS9wYWdlIG51bWJlciBmb3IgY29tcGF0aWJpbGl0eSlcclxuXHRcdCAqIC0gVXBkYXRlcyBoZWFkaW5nIHRleHQgXCJQYWdlIFhcIiB3aGlsZSBrZWVwaW5nIGRlbGV0ZSBidXR0b25cclxuXHRcdCAqIC0gU3luY3MgdGhpcy5wYWdlX2NvdW50ZXIgc28gbmV4dCBhZGRlZCBwYWdlIGlzIGNvcnJlY3RcclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge09iamVjdH0gW29wdHM9e31dXHJcblx0XHQgKiBAcGFyYW0ge3N0cmluZ30gW29wdHMuc291cmNlPSdzeXN0ZW0nXVxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdHJlbnVtYmVyX3BhZ2VzX2luX2NhbnZhcyhvcHRzID0ge30pIHtcclxuXHJcblx0XHRcdGNvbnN0IHNvdXJjZSA9IFN0cmluZyggb3B0cy5zb3VyY2UgfHwgJ3N5c3RlbScgKTtcclxuXHRcdFx0Y29uc3QgcGFnZXMgID0gdGhpcy5fZ2V0X3BhZ2VzX2luX2RvbV9vcmRlcigpO1xyXG5cclxuXHRcdFx0Zm9yICggbGV0IGkgPSAwOyBpIDwgcGFnZXMubGVuZ3RoOyBpKysgKSB7XHJcblxyXG5cdFx0XHRcdGNvbnN0IHBhZ2VfZWwgICAgID0gcGFnZXNbaV07XHJcblx0XHRcdFx0Y29uc3QgcGFnZV9udW1iZXIgPSBpICsgMTtcclxuXHJcblx0XHRcdFx0Ly8gS2VlcCBCT1RIIGF0dHJpYnV0ZXMgY29uc2lzdGVudCAoc29tZSBjb2RlIG1heSBzdGlsbCByZWFkIGRhdGEtcGFnZSkuXHJcblx0XHRcdFx0cGFnZV9lbC5zZXRBdHRyaWJ1dGUoICdkYXRhLXBhZ2VfbnVtYmVyJywgU3RyaW5nKCBwYWdlX251bWJlciApICk7XHJcblx0XHRcdFx0cGFnZV9lbC5zZXRBdHRyaWJ1dGUoICdkYXRhLXBhZ2UnLCBTdHJpbmcoIHBhZ2VfbnVtYmVyICkgKTtcclxuXHJcblx0XHRcdFx0Y29uc3QgaGVhZGluZ19lbCA9IHRoaXMuX2dldF9wYWdlX251bWJlcl9oZWFkaW5nX2VsKCBwYWdlX2VsICk7XHJcblx0XHRcdFx0aWYgKCBoZWFkaW5nX2VsICkge1xyXG5cdFx0XHRcdFx0dGhpcy5fc2V0X3BhZ2VfbnVtYmVyX2hlYWRpbmdfdGV4dCggaGVhZGluZ19lbCwgcGFnZV9udW1iZXIgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIElNUE9SVEFOVDpcclxuXHRcdFx0Ly8gS2VlcCB0aGUgY291bnRlciBhbGlnbmVkIHdpdGggdGhlIGN1cnJlbnQgYW1vdW50IG9mIHBhZ2VzLFxyXG5cdFx0XHQvLyBzbyBhZGRfcGFnZSgpIGNyZWF0ZXMgdGhlIG5leHQgY29ycmVjdCBudW1iZXIuXHJcblx0XHRcdHRoaXMucGFnZV9jb3VudGVyID0gcGFnZXMubGVuZ3RoO1xyXG5cclxuXHRcdFx0Ly8gT3B0aW9uYWw6IG5vdGlmeSBvdGhlciBVSSAodGFicywgZXRjLikuXHJcblx0XHRcdHRyeSB7XHJcblx0XHRcdFx0Y29uc3QgZXYgPSAod2luZG93LldQQkNfQkZCX0NvcmU/LldQQkNfQkZCX0V2ZW50cz8uUEFHRVNfUkVOVU1CRVJFRCkgfHwgJ3dwYmM6YmZiOnBhZ2VzLXJlbnVtYmVyZWQnO1xyXG5cdFx0XHRcdHRoaXMuYnVzPy5lbWl0Py4oIGV2LCB7IHNvdXJjZTogc291cmNlLCBwYWdlczogcGFnZXMubGVuZ3RoIH0gKTtcclxuXHRcdFx0fSBjYXRjaCAoIF9lICkge31cclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIFN0YXJ0IG9ic2VydmVyIHRoYXQgcmVudW1iZXJzIHBhZ2VzIGFmdGVyIGFkZC9kZWxldGUvcmVvcmRlci9sb2FkLlxyXG5cdFx0ICogT2JzZXJ2ZXMgb25seSBkaXJlY3QgY2hpbGRyZW4gY2hhbmdlcyB0byBhdm9pZCBmaXJpbmcgb24gZXZlcnkgZmllbGQgY2hhbmdlLlxyXG5cdFx0ICpcclxuXHRcdCAqIEByZXR1cm5zIHt2b2lkfVxyXG5cdFx0ICovXHJcblx0XHRfc3RhcnRfcGFnZXNfbnVtYmVyaW5nX29ic2VydmVyKCkge1xyXG5cclxuXHRcdFx0aWYgKCB0aGlzLl9wYWdlc19udW1iZXJpbmdfb2JzZXJ2ZXIgfHwgISB0aGlzLnBhZ2VzX2NvbnRhaW5lciApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGNvbnN0IGRvX3JlbnVtYmVyID0gV1BCQ19Gb3JtX0J1aWxkZXJfSGVscGVyLmRlYm91bmNlKCAoKSA9PiB7XHJcblx0XHRcdFx0dGhpcy5yZW51bWJlcl9wYWdlc19pbl9jYW52YXMoIHsgc291cmNlOiAnb2JzZXJ2ZXInIH0gKTtcclxuXHRcdFx0fSwgNTAgKTtcclxuXHJcblx0XHRcdHRoaXMuX3BhZ2VzX251bWJlcmluZ19vYnNlcnZlciA9IG5ldyBNdXRhdGlvbk9ic2VydmVyKCAobXV0YXRpb25zKSA9PiB7XHJcblxyXG5cdFx0XHRcdGxldCB0b3VjaGVkX3BhZ2VzID0gZmFsc2U7XHJcblxyXG5cdFx0XHRcdGZvciAoIGxldCBpID0gMDsgaSA8IG11dGF0aW9ucy5sZW5ndGg7IGkrKyApIHtcclxuXHRcdFx0XHRcdGNvbnN0IG0gPSBtdXRhdGlvbnNbaV07XHJcblx0XHRcdFx0XHRpZiAoICEgbSB8fCBtLnR5cGUgIT09ICdjaGlsZExpc3QnICkge1xyXG5cdFx0XHRcdFx0XHRjb250aW51ZTtcclxuXHRcdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0XHRjb25zdCBub2RlcyA9IFtdXHJcblx0XHRcdFx0XHRcdC5jb25jYXQoIEFycmF5LmZyb20oIG0uYWRkZWROb2RlcyB8fCBbXSApIClcclxuXHRcdFx0XHRcdFx0LmNvbmNhdCggQXJyYXkuZnJvbSggbS5yZW1vdmVkTm9kZXMgfHwgW10gKSApO1xyXG5cclxuXHRcdFx0XHRcdGZvciAoIGxldCBrID0gMDsgayA8IG5vZGVzLmxlbmd0aDsgaysrICkge1xyXG5cdFx0XHRcdFx0XHRjb25zdCBuID0gbm9kZXNba107XHJcblx0XHRcdFx0XHRcdGlmICggbiAmJiBuLm5vZGVUeXBlID09PSAxICYmIG4uY2xhc3NMaXN0ICYmIG4uY2xhc3NMaXN0LmNvbnRhaW5zKCAnd3BiY19iZmJfX3BhbmVsLS1wcmV2aWV3JyApICkge1xyXG5cdFx0XHRcdFx0XHRcdHRvdWNoZWRfcGFnZXMgPSB0cnVlO1xyXG5cdFx0XHRcdFx0XHRcdGJyZWFrO1xyXG5cdFx0XHRcdFx0XHR9XHJcblx0XHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdFx0aWYgKCB0b3VjaGVkX3BhZ2VzICkge1xyXG5cdFx0XHRcdFx0XHRicmVhaztcclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdGlmICggdG91Y2hlZF9wYWdlcyApIHtcclxuXHRcdFx0XHRcdGRvX3JlbnVtYmVyKCk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9ICk7XHJcblxyXG5cdFx0XHQvLyBJTVBPUlRBTlQ6IGNoaWxkTGlzdCBvbmx5IChubyBzdWJ0cmVlKSwgc28gZmllbGRzIGRyYWdnaW5nIHdvbuKAmXQgdHJpZ2dlciB0aGlzLlxyXG5cdFx0XHR0aGlzLl9wYWdlc19udW1iZXJpbmdfb2JzZXJ2ZXIub2JzZXJ2ZSggdGhpcy5wYWdlc19jb250YWluZXIsIHsgY2hpbGRMaXN0OiB0cnVlIH0gKTtcclxuXHJcblx0XHRcdC8vIEluaXRpYWwgcGFzcy5cclxuXHRcdFx0ZG9fcmVudW1iZXIoKTtcclxuXHRcdH1cclxuXHJcblx0XHQvLyAtLSBSZXNpemVyIC0tXHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBCaW5kIHRoZSByZXNpemUgbW91c2Vkb3duIGhhbmRsZXIgd2l0aCBhIGJhbGFuY2VkIGFzc2VydC5cclxuXHRcdCAqIC0gSWYgaGFuZGxlciBpcyBtaXNzaW5nOiBsb2cgYSBjbGVhciBlcnJvciBhbmQgZ3JhY2VmdWxseSBza2lwLFxyXG5cdFx0ICogICB0aGVuIGF0dGVtcHQgYSBvbmUtdGljayByZXRyeSAoY292ZXJzIGxhdGUgbW9kdWxlIGluaXQpLlxyXG5cdFx0ICogLSBPcHRpb25hbCBoYXJkLWZhaWwgaW4gZGV2IGlmIHdpbmRvdy5XUEJDX0RFVl9TVFJJQ1QgPT09IHRydWUuXHJcblx0XHQgKlxyXG5cdFx0ICogQHByaXZhdGVcclxuXHRcdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IHJlc2l6ZXJcclxuXHRcdCAqIEByZXR1cm5zIHtib29sZWFufSB0cnVlIGlmIGJvdW5kIGltbWVkaWF0ZWx5LCBmYWxzZSBvdGhlcndpc2VcclxuXHRcdCAqL1xyXG5cdFx0X2JpbmRfcmVzaXplcihyZXNpemVyKSB7XHJcblx0XHRcdGNvbnN0IGhhbmRsZXIgPSB0aGlzLmluaXRfcmVzaXplX2hhbmRsZXI7XHJcblx0XHRcdGlmICggdHlwZW9mIGhhbmRsZXIgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdFx0cmVzaXplci5hZGRFdmVudExpc3RlbmVyKCAnbW91c2Vkb3duJywgaGFuZGxlciApO1xyXG5cdFx0XHRcdHJldHVybiB0cnVlO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRjb25zdCBtc2cgPSAnV1BCQzogaW5pdF9yZXNpemVfaGFuZGxlciBtaXNzaW5nLiBDaGVjayB0aGF0IFdQQkNfQkZCX1Jlc2l6ZV9Db250cm9sbGVyIGlzIGxvYWRlZC9pbml0aWFsaXplZCBiZWZvcmUgdGhlIGJ1aWxkZXIuJztcclxuXHJcblx0XHRcdC8vIExvdWQgYnV0IG5vbi1mYXRhbCBieSBkZWZhdWx0LlxyXG5cdFx0XHRjb25zb2xlLmVycm9yKCBtc2cgKTtcclxuXHJcblx0XHRcdC8vIE9wdGlvbmFsIHN0cmljdCBkZXYgbW9kZTogdGhyb3cgdG8gc3VyZmFjZSBsb2FkLW9yZGVyIHByb2JsZW1zIGVhcmx5XHJcblx0XHRcdGlmICggd2luZG93LldQQkNfREVWX1NUUklDVCA9PT0gdHJ1ZSApIHtcclxuXHRcdFx0XHRzZXRUaW1lb3V0KCAoKSA9PiB7XHJcblx0XHRcdFx0XHR0aHJvdyBuZXcgRXJyb3IoIG1zZyApO1xyXG5cdFx0XHRcdH0sIDAgKTtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gT25lIGRlZmVycmVkIHJldHJ5IGluIGNhc2UgdGhlIHJlc2l6ZSBjb250cm9sbGVyIGF0dGFjaGVzIHNsaWdodGx5IGxhdGVyXHJcblx0XHRcdHNldFRpbWVvdXQoICgpID0+IHtcclxuXHRcdFx0XHRjb25zdCBsYXRlID0gdGhpcy5pbml0X3Jlc2l6ZV9oYW5kbGVyO1xyXG5cdFx0XHRcdGlmICggdHlwZW9mIGxhdGUgPT09ICdmdW5jdGlvbicgJiYgcmVzaXplci5pc0Nvbm5lY3RlZCApIHtcclxuXHRcdFx0XHRcdHJlc2l6ZXIuYWRkRXZlbnRMaXN0ZW5lciggJ21vdXNlZG93bicsIGxhdGUgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdH0sIDAgKTtcclxuXHJcblx0XHRcdHJldHVybiBmYWxzZTtcclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIEZhY3RvcnkgZm9yIGEgY29sdW1uIHJlc2l6ZXIgZWxlbWVudCB3aXRoIGJpbmRpbmcgaGFuZGxlZC5cclxuXHRcdCAqXHJcblx0XHQgKiBAcHJpdmF0ZVxyXG5cdFx0ICogQHJldHVybnMge0hUTUxEaXZFbGVtZW50fVxyXG5cdFx0ICovXHJcblx0XHRfY3JlYXRlX3Jlc2l6ZXIoKSB7XHJcblx0XHRcdGNvbnN0IHJlc2l6ZXIgPSBXUEJDX0Zvcm1fQnVpbGRlcl9IZWxwZXIuY3JlYXRlX2VsZW1lbnQoICdkaXYnLCAnd3BiY19iZmJfX2NvbHVtbi1yZXNpemVyJyApO1xyXG5cdFx0XHR0aGlzLl9iaW5kX3Jlc2l6ZXIoIHJlc2l6ZXIgKTtcclxuXHRcdFx0cmV0dXJuIHJlc2l6ZXI7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBSZW1vdmUgYW55IGV4aXN0aW5nIHJlc2l6ZXJzIGluc2lkZSBhIHJvdyBhbmQgcmVidWlsZCB0aGVtIGJldHdlZW4gY29sdW1ucy5cclxuXHRcdCAqXHJcblx0XHQgKiBAcHJpdmF0ZVxyXG5cdFx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gcm93X2VsIC0gVGhlIHNlY3Rpb24gcm93ICgud3BiY19iZmJfX3JvdylcclxuXHRcdCAqIEByZXR1cm5zIHt2b2lkfVxyXG5cdFx0ICovXHJcblx0XHRfcmVidWlsZF9yZXNpemVyc19mb3Jfcm93KHJvd19lbCkge1xyXG5cdFx0XHRpZiAoICFyb3dfZWwgKSByZXR1cm47XHJcblxyXG5cdFx0XHQvLyBSZW1vdmUgYWxsIGV4aXN0aW5nIHJlc2l6ZXJzXHJcblx0XHRcdHJvd19lbC5xdWVyeVNlbGVjdG9yQWxsKCAnOnNjb3BlID4gLndwYmNfYmZiX19jb2x1bW4tcmVzaXplcicgKS5mb3JFYWNoKCByID0+IHIucmVtb3ZlKCkgKTtcclxuXHJcblx0XHRcdC8vIFJlaW5zZXJ0IHJlc2l6ZXJzIGJldHdlZW4gY3VycmVudCBjb2x1bW5zXHJcblx0XHRcdGNvbnN0IGNvbHMgPSB0aGlzLl9nZXRfcm93X2NvbHMoIHJvd19lbCApO1xyXG5cdFx0XHRmb3IgKCBsZXQgaSA9IDA7IGkgPCBjb2xzLmxlbmd0aCAtIDE7IGkrKyApIHtcclxuXHRcdFx0XHRjb25zdCByZXNpemVyID0gdGhpcy5fY3JlYXRlX3Jlc2l6ZXIoKTtcclxuXHRcdFx0XHRjb2xzW2ldLmluc2VydEFkamFjZW50RWxlbWVudCggJ2FmdGVyZW5kJywgcmVzaXplciApO1xyXG5cdFx0XHR9XHJcblx0XHR9XHJcblxyXG5cdFx0Ly8gLS0gRW5kIFJlc2l6ZXIgLS1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIFNldCBmaWVsZCdzIElOVEVSTkFMIGlkIChkYXRhLWlkKS4gRG9lcyBub3QgcmViaW5kIGluc3BlY3Rvci5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBmaWVsZF9lbCAtIFRhcmdldCBmaWVsZCBlbGVtZW50LlxyXG5cdFx0ICogQHBhcmFtIHtzdHJpbmd9IG5ld0lkUmF3IC0gTmV3IGRlc2lyZWQgaW50ZXJuYWwgaWQuXHJcblx0XHQgKiBAcmV0dXJucyB7c3RyaW5nfSBBcHBsaWVkIGlkLlxyXG5cdFx0ICovXHJcblx0XHRfc2V0X2ZpZWxkX2lkKCBmaWVsZF9lbCwgbmV3SWRSYXcgKSB7XHJcblx0XHRcdGNvbnN0IHVuaXF1ZSA9IHRoaXMuaWQuc2V0X2ZpZWxkX2lkKCBmaWVsZF9lbCwgbmV3SWRSYXcsIC8qcmVuZGVyUHJldmlldyovIGZhbHNlICk7XHJcblx0XHRcdGlmICggdGhpcy5wcmV2aWV3X21vZGUgKSB7XHJcblx0XHRcdFx0dGhpcy5yZW5kZXJfcHJldmlldyggZmllbGRfZWwgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm4gdW5pcXVlO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogU2V0IGZpZWxkJ3MgUkVRVUlSRUQgSFRNTCBuYW1lIChkYXRhLW5hbWUpLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGZpZWxkX2VsIC0gVGFyZ2V0IGZpZWxkIGVsZW1lbnQuXHJcblx0XHQgKiBAcGFyYW0ge3N0cmluZ30gbmV3TmFtZVJhdyAtIERlc2lyZWQgSFRNTCBuYW1lLlxyXG5cdFx0ICogQHJldHVybnMge3N0cmluZ30gQXBwbGllZCB1bmlxdWUgbmFtZS5cclxuXHRcdCAqL1xyXG5cdFx0X3NldF9maWVsZF9uYW1lKCBmaWVsZF9lbCwgbmV3TmFtZVJhdyApIHtcclxuXHRcdFx0Y29uc3QgdW5pcXVlID0gdGhpcy5pZC5zZXRfZmllbGRfbmFtZSggZmllbGRfZWwsIG5ld05hbWVSYXcsIC8qcmVuZGVyUHJldmlldyovIGZhbHNlICk7XHJcblx0XHRcdGlmICggdGhpcy5wcmV2aWV3X21vZGUgKSB7XHJcblx0XHRcdFx0dGhpcy5yZW5kZXJfcHJldmlldyggZmllbGRfZWwgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm4gdW5pcXVlO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogU2V0IGZpZWxkJ3MgT1BUSU9OQUwgSFRNTCBpZCAoZGF0YS1odG1sX2lkKS4gRW1wdHkgcmVtb3ZlcyBpdC4gRW5zdXJlcyBzYW5pdGl6YXRpb24gYW5kIHVuaXF1ZW5lc3MgYW1vbmdcclxuXHRcdCAqIG90aGVyIGZpZWxkcyB0aGF0IGRlY2xhcmVkIEhUTUwgaWRzLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGZpZWxkX2VsIC0gVGFyZ2V0IGZpZWxkIGVsZW1lbnQuXHJcblx0XHQgKiBAcGFyYW0ge3N0cmluZ30gbmV3SHRtbElkUmF3IC0gRGVzaXJlZCBIVE1MIGlkIChvcHRpb25hbCkuXHJcblx0XHQgKiBAcmV0dXJucyB7c3RyaW5nfSBBcHBsaWVkIGh0bWxfaWQgb3IgZW1wdHkgc3RyaW5nLlxyXG5cdFx0ICovXHJcblx0XHRfc2V0X2ZpZWxkX2h0bWxfaWQoIGZpZWxkX2VsLCBuZXdIdG1sSWRSYXcgKSB7XHJcblx0XHRcdGNvbnN0IGFwcGxpZWQgPSB0aGlzLmlkLnNldF9maWVsZF9odG1sX2lkKCBmaWVsZF9lbCwgbmV3SHRtbElkUmF3LCAvKnJlbmRlclByZXZpZXcqLyBmYWxzZSApO1xyXG5cdFx0XHRpZiAoIHRoaXMucHJldmlld19tb2RlICkge1xyXG5cdFx0XHRcdHRoaXMucmVuZGVyX3ByZXZpZXcoIGZpZWxkX2VsICk7XHJcblx0XHRcdH1cclxuXHRcdFx0cmV0dXJuIGFwcGxpZWQ7XHJcblx0XHR9XHJcblxyXG5cdFx0Ly8gPT0gQWNjZXNzaWJpbGl0eSA9PVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogTGlnaHR3ZWlnaHQgQVJJQS1saXZlIGFubm91bmNlciBmb3IgYWNjZXNzaWJpbGl0eS9zdGF0dXMgbWVzc2FnZXMuXHJcblx0XHQgKiBLZXB0IGxvY2FsIHRvIHRoZSBidWlsZGVyIHNvIGNhbGxlcnMgY2FuIHNhZmVseSB1c2UgaXQuXHJcblx0XHQgKiBAcGFyYW0ge3N0cmluZ30gbXNnXHJcblx0XHQgKi9cclxuXHRcdF9hbm5vdW5jZShtc2cpIHtcclxuXHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRsZXQgbGl2ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCAnd3BiY19iZmJfX2FyaWFfbGl2ZScgKTtcclxuXHRcdFx0XHRpZiAoICFsaXZlICkge1xyXG5cdFx0XHRcdFx0bGl2ZSAgICA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoICdkaXYnICk7XHJcblx0XHRcdFx0XHRsaXZlLmlkID0gJ3dwYmNfYmZiX19hcmlhX2xpdmUnO1xyXG5cdFx0XHRcdFx0bGl2ZS5zZXRBdHRyaWJ1dGUoICdhcmlhLWxpdmUnLCAncG9saXRlJyApO1xyXG5cdFx0XHRcdFx0bGl2ZS5zZXRBdHRyaWJ1dGUoICdhcmlhLWF0b21pYycsICd0cnVlJyApO1xyXG5cdFx0XHRcdFx0bGl2ZS5zdHlsZS5wb3NpdGlvbiA9ICdhYnNvbHV0ZSc7XHJcblx0XHRcdFx0XHRsaXZlLnN0eWxlLmxlZnQgICAgID0gJy05OTk5cHgnO1xyXG5cdFx0XHRcdFx0bGl2ZS5zdHlsZS50b3AgICAgICA9ICdhdXRvJztcclxuXHRcdFx0XHRcdGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoIGxpdmUgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdFx0bGl2ZS50ZXh0Q29udGVudCA9ICcnO1xyXG5cdFx0XHRcdHNldFRpbWVvdXQoICgpID0+IHtcclxuXHRcdFx0XHRcdGxpdmUudGV4dENvbnRlbnQgPSBTdHJpbmcoIG1zZyB8fCAnJyApO1xyXG5cdFx0XHRcdH0sIDEwICk7XHJcblx0XHRcdH0gY2F0Y2ggKCBlICkge1xyXG5cdFx0XHRcdC8vIG5vLW9wOiBub24tZmF0YWwgVVggaGVscGVyLlxyXG5cdFx0XHR9XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBDZW50cmFsIHBsYWNlIHRvIHJlZ2lzdGVyIERPTSBsaXN0ZW5lcnMgZm9yIGxhdGVyIHRlYXJkb3duLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwcml2YXRlXHJcblx0XHQgKiBAcGFyYW0ge0V2ZW50VGFyZ2V0fSB0YXJnZXQgLSBUYXJnZXQgdG8gYmluZCBvbi5cclxuXHRcdCAqIEBwYXJhbSB7c3RyaW5nfSB0eXBlIC0gRXZlbnQgdHlwZS5cclxuXHRcdCAqIEBwYXJhbSB7RXZlbnRMaXN0ZW5lcn0gaGFuZGxlciAtIEhhbmRsZXIgZnVuY3Rpb24uXHJcblx0XHQgKiBAcGFyYW0ge2Jvb2xlYW58QWRkRXZlbnRMaXN0ZW5lck9wdGlvbnN9IFtvcHRzPWZhbHNlXSAtIExpc3RlbmVyIG9wdGlvbnMuXHJcblx0XHQgKiBAcmV0dXJucyB7dm9pZH1cclxuXHRcdCAqL1xyXG5cdFx0X29uKCB0YXJnZXQsIHR5cGUsIGhhbmRsZXIsIG9wdHMgPSBmYWxzZSApIHtcclxuXHRcdFx0aWYgKCAhIHRoaXMuX2hhbmRsZXJzICkge1xyXG5cdFx0XHRcdHRoaXMuX2hhbmRsZXJzID0gW107XHJcblx0XHRcdH1cclxuXHRcdFx0dGFyZ2V0LmFkZEV2ZW50TGlzdGVuZXIoIHR5cGUsIGhhbmRsZXIsIG9wdHMgKTtcclxuXHRcdFx0dGhpcy5faGFuZGxlcnMucHVzaCggeyB0YXJnZXQsIHR5cGUsIGhhbmRsZXIsIG9wdHMgfSApO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8vIC0tIENoZWNrIFVzYWdlIExpbWl0cyBIZWxwZXJzIC0tXHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBSZXR1cm4gdGhlIHVzYWdlIGtleSBmb3IgYSBmaWVsZCBub2RlIChwYWxldHRlIHVzZXMgZGF0YS11c2FnZV9rZXk7IGZhbGxiYWNrIHRvIHR5cGUpLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSBmaWVsZF9lbFxyXG5cdFx0ICogQHJldHVybnMge3N0cmluZ3wqfVxyXG5cdFx0ICogQHByaXZhdGVcclxuXHRcdCAqL1xyXG5cdFx0X2dldF91c2FnZV9rZXkoZmllbGRfZWwpIHtcclxuXHRcdFx0cmV0dXJuIGZpZWxkX2VsPy5kYXRhc2V0Py51c2FnZV9rZXkgfHwgZmllbGRfZWw/LmRhdGFzZXQ/LnR5cGUgfHwgJ2ZpZWxkJztcclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIENvdW50IGhvdyBtYW55IG9mIGEgZ2l2ZW4ga2V5IGFyZSBhbHJlYWR5IHByZXNlbnQgaW4gdGhlIGNhbnZhcy5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ga2V5XHJcblx0XHQgKiBAcmV0dXJucyB7KnxudW1iZXJ9XHJcblx0XHQgKiBAcHJpdmF0ZVxyXG5cdFx0ICovXHJcblx0XHRfY291bnRfdXNlZF9pbl9jYW52YXMoa2V5KSB7XHJcblx0XHRcdGlmICggISB0aGlzLnBhZ2VzX2NvbnRhaW5lciApIHtcclxuXHRcdFx0XHRyZXR1cm4gMDtcclxuXHRcdFx0fVxyXG5cdFx0XHRjb25zdCBlc2MgPSB3aW5kb3cuV1BCQ19CRkJfQ29yZT8uV1BCQ19CRkJfU2FuaXRpemU/LmVzY19hdHRyX3ZhbHVlX2Zvcl9zZWxlY3Rvcj8uKCBrZXkgKSB8fCBrZXkucmVwbGFjZSggL1wiL2csICdcXFxcXCInICk7XHJcblx0XHRcdC8vIG1hdGNoIGJ5IHVzYWdlX2tleSBmaXJzdCwgdGhlbiBieSB0eXBlIGFzIGEgZmFsbGJhY2sgKG9sZGVyIGZpZWxkcykuXHJcblx0XHRcdHJldHVybiB0aGlzLnBhZ2VzX2NvbnRhaW5lci5xdWVyeVNlbGVjdG9yQWxsKCBgLndwYmNfYmZiX19maWVsZFtkYXRhLXVzYWdlX2tleT1cIiR7ZXNjfVwiXSwgLndwYmNfYmZiX19maWVsZFtkYXRhLXR5cGU9XCIke2VzY31cIl1gICkubGVuZ3RoO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogUmVhZCB0aGUgbnVtZXJpYyBsaW1pdCBmb3IgYSB1c2FnZSBrZXkgZnJvbSBhbnkgcGFsZXR0ZSBpdGVtOyBJbmZpbml0eSBpZiBub3Qgc3BlY2lmaWVkLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSBrZXlcclxuXHRcdCAqIEByZXR1cm5zIHtudW1iZXJ9XHJcblx0XHQgKiBAcHJpdmF0ZVxyXG5cdFx0ICovXHJcblx0XHRfZ2V0X3BhbGV0dGVfbGltaXRfZm9yX2tleShrZXkpIHtcclxuXHRcdFx0Ly8gcHJlZmVyIHNjYW5uaW5nIGJ1aWxkZXIta25vd24gcGFsZXR0ZXMgKHN1cHBvcnRzIG11bHRpcGxlIHBhbGV0dGVzKS5cclxuXHRcdFx0Y29uc3QgY2FuZGlkYXRlcyA9ICh0aGlzLnBhbGV0dGVfdWxzIHx8IFtdKVxyXG5cdFx0XHRcdC5tYXAoIHVsID0+IHVsLnF1ZXJ5U2VsZWN0b3IoIGBbZGF0YS1pZD1cIiR7a2V5fVwiXSwgW2RhdGEtdXNhZ2Vfa2V5PVwiJHtrZXl9XCJdYCApIClcclxuXHRcdFx0XHQuZmlsdGVyKCBCb29sZWFuICk7XHJcblxyXG5cdFx0XHRjb25zdCBwZWwgPSBjYW5kaWRhdGVzWzBdIHx8IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoIGAud3BiY19iZmJfX3BhbmVsX2ZpZWxkX3R5cGVzX191bCBbZGF0YS1pZD1cIiR7a2V5fVwiXSwgLndwYmNfYmZiX19wYW5lbF9maWVsZF90eXBlc19fdWwgW2RhdGEtdXNhZ2Vfa2V5PVwiJHtrZXl9XCJdYCApO1xyXG5cclxuXHRcdFx0Y29uc3QgbiA9IE51bWJlciggcGVsPy5kYXRhc2V0Py51c2FnZW51bWJlciApO1xyXG5cdFx0XHRyZXR1cm4gTnVtYmVyLmlzRmluaXRlKCBuICkgPyBuIDogSW5maW5pdHk7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBUYWxseSBob3cgbWFueSBvZiBlYWNoIHVzYWdlIGtleSBleGlzdCBpbnNpZGUgYSBzdWJ0cmVlIChmaWVsZHMgb25seSkuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHJvb3RfZWxcclxuXHRcdCAqIEByZXR1cm5zIHt7fX1cclxuXHRcdCAqIEBwcml2YXRlXHJcblx0XHQgKi9cclxuXHRcdF90YWxseV91c2FnZV9pbl9zdWJ0cmVlKHJvb3RfZWwpIHtcclxuXHRcdFx0Y29uc3QgdGFsbHkgPSB7fTtcclxuXHRcdFx0aWYgKCAhIHJvb3RfZWwgKSB7XHJcblx0XHRcdFx0cmV0dXJuIHRhbGx5O1xyXG5cdFx0XHR9XHJcblx0XHRcdHJvb3RfZWwucXVlcnlTZWxlY3RvckFsbCggJy53cGJjX2JmYl9fZmllbGQnICkuZm9yRWFjaCggZiA9PiB7XHJcblx0XHRcdFx0Y29uc3QgayAgPSB0aGlzLl9nZXRfdXNhZ2Vfa2V5KCBmICk7XHJcblx0XHRcdFx0dGFsbHlba10gPSAodGFsbHlba10gfHwgMCkgKyAxO1xyXG5cdFx0XHR9ICk7XHJcblx0XHRcdHJldHVybiB0YWxseTtcclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIFByZWZsaWdodCB1c2FnZSBmb3IgYSBub3QteWV0LWluc2VydGVkIGNsb25lLlxyXG5cdFx0ICogc3RyYXRlZ3k6XHJcblx0XHQgKiAgIC0gJ2Jsb2NrJyAoZGVmYXVsdCkgLT4gcmV0dXJuIG9mZmVuZGVycyBpZiBhbnkgbGltaXQgd291bGQgYmUgZXhjZWVkZWRcclxuXHRcdCAqICAgLSAnc3RyaXAnICAgICAgICAgICAtPiBtdXRhdGUgY2xvbmUgdG8gcmVtb3ZlIG92ZXItbGltaXQgZmllbGRzIGFuZCBwcm9jZWVkXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIGNsb25lXHJcblx0XHQgKiBAcGFyYW0gc3RyYXRlZ3lcclxuXHRcdCAqIEByZXR1cm5zIHt7b2s6dHJ1ZX18e29rOmZhbHNlLCBvZmZlbmRlcnM6QXJyYXk8e2tleTpzdHJpbmcsIGxpbWl0Om51bWJlciwgdXNlZDpudW1iZXIsIGFkZDpudW1iZXJ9Pn19XHJcblx0XHQgKiBAcHJpdmF0ZVxyXG5cdFx0ICovXHJcblx0XHRfcHJlZmxpZ2h0X3VzYWdlX2Zvcl9jbG9uZShjbG9uZSwgc3RyYXRlZ3kgPSAnYmxvY2snKSB7XHJcblx0XHRcdGNvbnN0IG9mZmVuZGVycyA9IFtdO1xyXG5cdFx0XHRjb25zdCB0YWxseSAgICAgPSB0aGlzLl90YWxseV91c2FnZV9pbl9zdWJ0cmVlKCBjbG9uZSApO1xyXG5cclxuXHRcdFx0T2JqZWN0LmVudHJpZXMoIHRhbGx5ICkuZm9yRWFjaCggKFsga2V5LCBhZGRDb3VudCBdKSA9PiB7XHJcblx0XHRcdFx0Y29uc3QgbGltaXQgPSB0aGlzLl9nZXRfcGFsZXR0ZV9saW1pdF9mb3Jfa2V5KCBrZXkgKTtcclxuXHRcdFx0XHRpZiAoICFOdW1iZXIuaXNGaW5pdGUoIGxpbWl0ICkgKSByZXR1cm47ICAvLyBubyBsaW1pdCBkZWNsYXJlZCAtPiBpZ25vcmVcclxuXHJcblx0XHRcdFx0Y29uc3QgdXNlZCAgICAgID0gdGhpcy5fY291bnRfdXNlZF9pbl9jYW52YXMoIGtleSApO1xyXG5cdFx0XHRcdGNvbnN0IHJlbWFpbmluZyA9IGxpbWl0IC0gdXNlZDtcclxuXHJcblx0XHRcdFx0aWYgKCByZW1haW5pbmcgPj0gYWRkQ291bnQgKSByZXR1cm47ICAgIC8vIHNhZmVcclxuXHJcblx0XHRcdFx0aWYgKCBzdHJhdGVneSA9PT0gJ3N0cmlwJyApIHtcclxuXHRcdFx0XHRcdC8vIEtlZXAgb25seSB0aGUgcmVtYWluaW5nIGNhcGFjaXR5OyByZW1vdmUgZXh0cmFzIGZyb20gdGhlIGNsb25lXHJcblx0XHRcdFx0XHRjb25zdCBub2RlcyAgICA9IEFycmF5LmZyb20oIGNsb25lLnF1ZXJ5U2VsZWN0b3JBbGwoXHJcblx0XHRcdFx0XHRcdGAud3BiY19iZmJfX2ZpZWxkW2RhdGEtdXNhZ2Vfa2V5PVwiJHtrZXl9XCJdLCAud3BiY19iZmJfX2ZpZWxkW2RhdGEtdHlwZT1cIiR7a2V5fVwiXWBcclxuXHRcdFx0XHRcdCkgKTtcclxuXHRcdFx0XHRcdGNvbnN0IHRvUmVtb3ZlID0gbm9kZXMuc2xpY2UoIE1hdGgubWF4KCAwLCByZW1haW5pbmcgKSApO1xyXG5cdFx0XHRcdFx0dG9SZW1vdmUuZm9yRWFjaCggbiA9PiBuLnJlbW92ZSgpICk7XHJcblx0XHRcdFx0fSBlbHNlIHtcclxuXHRcdFx0XHRcdG9mZmVuZGVycy5wdXNoKCB7IGtleSwgbGltaXQsIHVzZWQsIGFkZDogYWRkQ291bnQgfSApO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fSApO1xyXG5cclxuXHRcdFx0aWYgKCBzdHJhdGVneSA9PT0gJ3N0cmlwJyApIHtcclxuXHRcdFx0XHQvLyBBZnRlciBzdHJpcHBpbmcsIHJlLWNoZWNrOyBpZiBzdGlsbCBvdmVyIChlLmcuIHJlbWFpbmluZyA8IDAgZm9yIG11bHRpcGxlIGtleXMpLCB0cmVhdCBhcyBvZmZlbmRlcnMuXHJcblx0XHRcdFx0Y29uc3QgcmUgICAgICAgPSB0aGlzLl90YWxseV91c2FnZV9pbl9zdWJ0cmVlKCBjbG9uZSApO1xyXG5cdFx0XHRcdGNvbnN0IHN0aWxsQmFkID0gT2JqZWN0LmVudHJpZXMoIHJlICkuc29tZSggKFsga2V5LCBhZGQgXSkgPT4ge1xyXG5cdFx0XHRcdFx0Y29uc3QgbGltaXQgPSB0aGlzLl9nZXRfcGFsZXR0ZV9saW1pdF9mb3Jfa2V5KCBrZXkgKTtcclxuXHRcdFx0XHRcdHJldHVybiBOdW1iZXIuaXNGaW5pdGUoIGxpbWl0ICkgJiYgKHRoaXMuX2NvdW50X3VzZWRfaW5fY2FudmFzKCBrZXkgKSArIGFkZCkgPiBsaW1pdDtcclxuXHRcdFx0XHR9ICk7XHJcblx0XHRcdFx0cmV0dXJuIHN0aWxsQmFkID8geyBvazogZmFsc2UsIG9mZmVuZGVycyB9IDogeyBvazogdHJ1ZSB9O1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRyZXR1cm4gb2ZmZW5kZXJzLmxlbmd0aCA/IHsgb2s6IGZhbHNlLCBvZmZlbmRlcnMgfSA6IHsgb2s6IHRydWUgfTtcclxuXHRcdH1cclxuXHJcblx0XHQvLyA9PSBBamF4ID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XHJcblxyXG5cdFx0Ly8gPT0gQXV0byBMb2FkIEZvcm0gb24gU3RhcnQgPT1cclxuXHRcdC8qKlxyXG5cdFx0ICogQXV0by1sb2FkIGN1cnJlbnQgZm9ybSBjb25maWcgZnJvbSBEQi9sZWdhY3kgdmlhIGFkbWluLWFqYXguXHJcblx0XHQgKlxyXG5cdFx0ICogLSBJZiBCRkIgc3RydWN0dXJlIGV4aXN0cyAtPiBsb2FkcyBpdC5cclxuXHRcdCAqIC0gSWYgbGVnYWN5IGVuZ2luZSByZXR1cm5zIGVtcHR5IHN0cnVjdHVyZSAtPiB0cmVhdHMgYXMgbG9hZGVkIGFuZCBjcmVhdGVzIGEgYmxhbmsgcGFnZS5cclxuXHRcdCAqIC0gUmV0dXJucyB0cnVlIGlmIEFKQVggc3VjY2VlZGVkIChldmVuIGlmIHN0cnVjdHVyZSBpcyBlbXB0eSksIGZhbHNlIG90aGVyd2lzZS5cclxuXHRcdCAqXHJcblx0XHQgKiBAcmV0dXJucyB7UHJvbWlzZTxib29sZWFuPn1cclxuXHRcdCAqL1xyXG5cdFx0YXN5bmMgX2F1dG9fbG9hZF9pbml0aWFsX2Zvcm1fZnJvbV9hamF4KCkge1xyXG5cclxuXHRcdFx0Ly8gSW5pdGlhbCBQYXJhbWV0ZXJzIGZvciBmb3JtIGxvYWRpbmcgb24gcGFnZSByZWZyZXNoIC8gbG9hZC4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgLy8gaW5mbzogSU5JVF9GT1JNX0xPQUQuXHJcblx0XHRcdGNvbnN0IGNmZyA9IHdpbmRvdy5XUEJDX0JGQl9BamF4IHx8IHt9O1xyXG5cclxuXHRcdFx0aWYgKCAhIGNmZy51cmwgfHwgISBjZmcubm9uY2VfbG9hZCApIHtcclxuXHRcdFx0XHRyZXR1cm4gZmFsc2U7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGNvbnN0IHBheWxvYWQgPSB7XHJcblx0XHRcdFx0YWN0aW9uICAgOiBjZmcubG9hZF9hY3Rpb24gfHwgJ1dQQkNfQUpYX0JGQl9MT0FEX0ZPUk1fQ09ORklHJyxcclxuXHRcdFx0XHRub25jZSAgICA6IGNmZy5ub25jZV9sb2FkIHx8ICcnLFxyXG5cdFx0XHRcdGZvcm1fbmFtZTogY2ZnLmZvcm1fbmFtZSB8fCAnc3RhbmRhcmQnXHJcblx0XHRcdH07XHJcblxyXG5cdFx0XHRjb25zdCByID0gYXdhaXQgd3BiY19iZmJfX3Bvc3RfYWpheF9wcm9taXNlKCBjZmcudXJsLCBwYXlsb2FkICk7XHJcblxyXG5cdFx0XHRpZiAoIHIuc3RhdHVzICE9PSAyMDAgKSB7XHJcblx0XHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRsZXQgcmVzcCA9IG51bGw7XHJcblx0XHRcdHRyeSB7XHJcblx0XHRcdFx0cmVzcCA9IEpTT04ucGFyc2UoIHIudGV4dCApO1xyXG5cdFx0XHR9IGNhdGNoICggX2UgKSB7XHJcblx0XHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRpZiAoICEgcmVzcCB8fCAhIHJlc3Auc3VjY2VzcyB8fCAhIHJlc3AuZGF0YSApIHtcclxuXHRcdFx0XHRyZXR1cm4gZmFsc2U7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGNvbnN0IGRhdGEgICA9IHJlc3AuZGF0YSB8fCB7fTtcclxuXHRcdFx0Y29uc3QgZW5naW5lID0gU3RyaW5nKCBkYXRhLmVuZ2luZSB8fCAnJyApLnRvTG93ZXJDYXNlKCk7XHJcblxyXG5cdFx0XHQvLyBBcHBseSBBZHZhbmNlZCBNb2RlIHRleHRzIChhbHdheXMgdXNlZnVsIGZvciBsZWdhY3kpLlxyXG5cdFx0XHRpZiAoIHR5cGVvZiBkYXRhLmFkdmFuY2VkX2Zvcm0gIT09ICd1bmRlZmluZWQnIHx8IHR5cGVvZiBkYXRhLmNvbnRlbnRfZm9ybSAhPT0gJ3VuZGVmaW5lZCcgKSB7XHJcblxyXG5cdFx0XHRcdGNvbnN0IGFmID0gU3RyaW5nKCBkYXRhLmFkdmFuY2VkX2Zvcm0gfHwgJycgKTtcclxuXHRcdFx0XHRjb25zdCBjZiA9IFN0cmluZyggZGF0YS5jb250ZW50X2Zvcm0gfHwgJycgKTtcclxuXHJcblx0XHRcdFx0Y29uc3QgdGFfZm9ybSAgICA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCAnd3BiY19iZmJfX2FkdmFuY2VkX2Zvcm1fZWRpdG9yJyApO1xyXG5cdFx0XHRcdGNvbnN0IHRhX2NvbnRlbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCggJ3dwYmNfYmZiX19jb250ZW50X2Zvcm1fZWRpdG9yJyApO1xyXG5cclxuXHRcdFx0XHRpZiAoIHRhX2Zvcm0gKSB7XHJcblx0XHRcdFx0XHR0YV9mb3JtLnZhbHVlID0gYWY7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdGlmICggdGFfY29udGVudCApIHtcclxuXHRcdFx0XHRcdHRhX2NvbnRlbnQudmFsdWUgPSBjZjtcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdC8vIE9OTFkgc3VwcG9ydGVkOiBzZXR0aW5ncy5iZmJfb3B0aW9ucy5hZHZhbmNlZF9tb2RlX3NvdXJjZSAoZmFsbGJhY2sgdG8gY2ZnLnNhdmVfc291cmNlIG9yICdidWlsZGVyJykuXHJcblx0XHRcdFx0bGV0IGFkdl9tb2RlX3NyYyA9ICcnO1xyXG5cdFx0XHRcdGlmICggdHlwZW9mIGRhdGEuc2V0dGluZ3MgIT09ICd1bmRlZmluZWQnICkge1xyXG5cdFx0XHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRcdFx0Y29uc3QgcyA9ICh0eXBlb2YgZGF0YS5zZXR0aW5ncyA9PT0gJ3N0cmluZycpID8gSlNPTi5wYXJzZSggZGF0YS5zZXR0aW5ncyApIDogZGF0YS5zZXR0aW5ncztcclxuXHRcdFx0XHRcdFx0YWR2X21vZGVfc3JjID0gKHMgJiYgcy5iZmJfb3B0aW9ucyAmJiBzLmJmYl9vcHRpb25zLmFkdmFuY2VkX21vZGVfc291cmNlKSA/IFN0cmluZyggcy5iZmJfb3B0aW9ucy5hZHZhbmNlZF9tb2RlX3NvdXJjZSApIDogJyc7XHJcblx0XHRcdFx0XHR9IGNhdGNoICggX2UgKSB7fVxyXG5cdFx0XHRcdH1cclxuXHRcdFx0XHRpZiAoICEgYWR2X21vZGVfc3JjICkge1xyXG5cdFx0XHRcdFx0YWR2X21vZGVfc3JjID0gKHdpbmRvdy5XUEJDX0JGQl9BamF4ICYmIHdpbmRvdy5XUEJDX0JGQl9BamF4LnNhdmVfc291cmNlKSA/IFN0cmluZyggd2luZG93LldQQkNfQkZCX0FqYXguc2F2ZV9zb3VyY2UgKSA6ICdidWlsZGVyJztcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdHdwYmNfYmZiX19kaXNwYXRjaF9ldmVudF9zYWZlKCAnd3BiYzpiZmI6YWR2YW5jZWRfdGV4dDphcHBseScsIHtcclxuXHRcdFx0XHRcdGFkdmFuY2VkX2Zvcm0gICAgICAgOiBhZixcclxuXHRcdFx0XHRcdGNvbnRlbnRfZm9ybSAgICAgICAgOiBjZixcclxuXHRcdFx0XHRcdGFkdmFuY2VkX21vZGVfc291cmNlOiBhZHZfbW9kZV9zcmNcclxuXHRcdFx0XHR9ICk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIEFwcGx5IGxvY2FsIGZvcm0gc2V0dGluZ3MgdG8gVUkgKGlmIHByb3ZpZGVkKS5cclxuXHRcdFx0aWYgKCBkYXRhLnNldHRpbmdzICkge1xyXG5cdFx0XHRcdHdwYmNfYmZiX19kaXNwYXRjaF9ldmVudF9zYWZlKCAnd3BiYzpiZmI6Zm9ybV9zZXR0aW5nczphcHBseScsIHtcclxuXHRcdFx0XHRcdHNldHRpbmdzIDogZGF0YS5zZXR0aW5ncyxcclxuXHRcdFx0XHRcdGZvcm1fbmFtZTogY2ZnLmZvcm1fbmFtZSB8fCAnc3RhbmRhcmQnXHJcblx0XHRcdFx0fSApO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHR3cGJjX2JmYl9fZGlzcGF0Y2hfZXZlbnRfc2FmZSggJ3dwYmM6YmZiOmZvcm06YWpheF9sb2FkZWQnLCB7XHJcblx0XHRcdFx0bG9hZGVkX2RhdGE6IGRhdGEsXHJcblx0XHRcdFx0Zm9ybV9uYW1lICA6IGNmZy5mb3JtX25hbWUgfHwgJ3N0YW5kYXJkJ1xyXG5cdFx0XHR9ICk7XHJcblxyXG5cdFx0XHQvLyBTdHJ1Y3R1cmUgbWF5IGJlIFtdIGZvciBsZWdhY3kgZW5naW5lcy5cclxuXHRcdFx0Y29uc3Qgc3RydWN0dXJlID0gQXJyYXkuaXNBcnJheSggZGF0YS5zdHJ1Y3R1cmUgKSA/IGRhdGEuc3RydWN0dXJlIDogW107XHJcblxyXG5cdFx0XHRpZiAoIHN0cnVjdHVyZS5sZW5ndGggPiAwICkge1xyXG5cdFx0XHRcdHRoaXMubG9hZF9zYXZlZF9zdHJ1Y3R1cmUoIHN0cnVjdHVyZSApO1xyXG5cclxuXHRcdFx0XHQvLyBSZS1hcHBseSBlZmZlY3RzIEFGVEVSIHN0cnVjdHVyZSByZWJ1aWxkIGNyZWF0ZWQgdGhlIGZpbmFsIERPTS5cclxuXHRcdFx0XHR0cnkge1xyXG5cdFx0XHRcdFx0aWYgKCB3LldQQkNfQkZCX1NldHRpbmdzX0VmZmVjdHMgJiYgdHlwZW9mIHcuV1BCQ19CRkJfU2V0dGluZ3NfRWZmZWN0cy5yZWFwcGx5X2FmdGVyX2NhbnZhcyA9PT0gJ2Z1bmN0aW9uJyApIHtcclxuXHRcdFx0XHRcdFx0dy5XUEJDX0JGQl9TZXR0aW5nc19FZmZlY3RzLnJlYXBwbHlfYWZ0ZXJfY2FudmFzKCBkYXRhLnNldHRpbmdzLCB7XHJcblx0XHRcdFx0XHRcdFx0c291cmNlICAgOiAnYWpheF9sb2FkJyxcclxuXHRcdFx0XHRcdFx0XHRmb3JtX25hbWU6IGNmZy5mb3JtX25hbWUgfHwgJ3N0YW5kYXJkJ1xyXG5cdFx0XHRcdFx0XHR9ICk7XHJcblx0XHRcdFx0XHR9XHJcblx0XHRcdFx0fSBjYXRjaCAoIF9lX2Z4ICkge31cclxuXHJcblx0XHRcdFx0cmV0dXJuIHRydWU7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIElNUE9SVEFOVDogTGVnYWN5IGxvYWQgaXMgc3RpbGwgYSB2YWxpZCBcImxvYWRlZFwiIHN0YXRlLlxyXG5cdFx0XHQvLyBDcmVhdGUgYSBibGFuayBwYWdlIChzbyB0aGUgY2FudmFzIGlzbid0IGVtcHR5KSwgYW5kIERPIE5PVCBmYWxsYmFjayB0byBleGFtcGxlLlxyXG5cdFx0XHR0aGlzLmFkZF9wYWdlKCk7XHJcblxyXG5cdFx0XHR0cnkge1xyXG5cdFx0XHRcdGlmICggdy5XUEJDX0JGQl9TZXR0aW5nc19FZmZlY3RzICYmIHR5cGVvZiB3LldQQkNfQkZCX1NldHRpbmdzX0VmZmVjdHMucmVhcHBseV9hZnRlcl9jYW52YXMgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdFx0XHR3LldQQkNfQkZCX1NldHRpbmdzX0VmZmVjdHMucmVhcHBseV9hZnRlcl9jYW52YXMoIGRhdGEuc2V0dGluZ3MsIHtcclxuXHRcdFx0XHRcdFx0c291cmNlICAgOiAnYWpheF9sb2FkX2xlZ2FjeScsXHJcblx0XHRcdFx0XHRcdGZvcm1fbmFtZTogY2ZnLmZvcm1fbmFtZSB8fCAnc3RhbmRhcmQnXHJcblx0XHRcdFx0XHR9ICk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9IGNhdGNoICggX2VfZngyICkge31cclxuXHJcblx0XHRcdGpRdWVyeSggJy53cGJjX2JmYl9fdG9wX3RhYl9zZWN0aW9uX19idWlsZGVyX3RhYiAud3BiY19zcGluc19sb2FkaW5nX2NvbnRhaW5lcicgKS5wYXJlbnRzKCAnLndwYmNfYmZiX19wYW5lbC0tcHJldmlldycgKS5yZW1vdmUoKTtcclxuXHRcdFx0Ly8gT3B0aW9uYWw6IG9uZS10aW1lIG5vdGljZSBmb3IgbGVnYWN5LlxyXG5cdFx0XHR0cnkge1xyXG5cdFx0XHRcdGlmICggZW5naW5lICYmIGVuZ2luZS5pbmRleE9mKCAnbGVnYWN5XycgKSA9PT0gMCAmJiB0eXBlb2Ygd2luZG93LndwYmNfYWRtaW5fc2hvd19tZXNzYWdlID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdFx0d2luZG93LndwYmNfYWRtaW5fc2hvd19tZXNzYWdlKCAnTG9hZGVkIGxlZ2FjeSBmb3JtLiBVc2Ug4oCcSW1wb3J0IGZyb20gU2ltcGxlIEZvcm3igJ0gdG8gY29udmVydCB0byBCdWlsZGVyLicsICd3YXJuaW5nJywgNjAwMCApO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fSBjYXRjaCAoIF9lMiApIHt9XHJcblxyXG5cdFx0XHRyZXR1cm4gdHJ1ZTtcclxuXHRcdH1cclxuXHJcblxyXG5cdFx0Ly8gPT0gQXV0by1vcGVuIFwiQXBwbHkgVGVtcGxhdGVcIiBtb2RhbCA9PVxyXG5cdFx0LyoqXHJcblx0XHQgKiBBdXRvLW9wZW4gXCJBcHBseSBUZW1wbGF0ZVwiIG1vZGFsIGlmIFVSTCBoYXM6XHJcblx0XHQgKiAgICZhdXRvX29wZW5fdGVtcGxhdGU9U2VydmljZStEdXJhdGlvblxyXG5cdFx0ICpcclxuXHRcdCAqIFRoaXMgd2lsbCBwcmVmaWxsIHRoZSBtb2RhbCBzZWFyY2ggaW5wdXQgYW5kIHRyaWdnZXIgc2VydmVyLXNpZGUgc2VhcmNoXHJcblx0XHQgKiAodGl0bGUgLyBzbHVnIC8gZGVzY3JpcHRpb24pIHZpYSB5b3VyIHRlbXBsYXRlcyBsaXN0aW5nIGVuZHBvaW50LlxyXG5cdFx0ICpcclxuXHRcdCAqIFNlY3VyaXR5OlxyXG5cdFx0ICogLSBkZWNvZGVzIHNhZmVseVxyXG5cdFx0ICogLSBzdHJpcHMgY29udHJvbCBjaGFyc1xyXG5cdFx0ICogLSBjbGFtcHMgbGVuZ3RoXHJcblx0XHQgKiAtIG5ldmVyIGluamVjdHMgSFRNTCAob25seSBzZXRzIGlucHV0LnZhbHVlKVxyXG5cdFx0ICpcclxuXHRcdCAqIEByZXR1cm5zIHtQcm9taXNlPGJvb2xlYW4+fSBUcnVlIGlmIGF1dG8tb3BlbiB3YXMgdHJpZ2dlcmVkLlxyXG5cdFx0ICovXHJcblx0XHRhc3luYyBfYXV0b19vcGVuX2FwcGx5X3RlbXBsYXRlX21vZGFsX2Zyb21fdXJsKCkge1xyXG5cclxuXHRcdFx0dHJ5IHtcclxuXHRcdFx0XHQvLyBPbmUtdGltZSBwZXIgcGFnZSBsb2FkIChhdm9pZCBkb3VibGUgb3BlbiB3aGVuIGNhbGxlZCBmcm9tIG11bHRpcGxlIHBhdGhzKS5cclxuXHRcdFx0XHRpZiAoIHdpbmRvdy5fX3dwYmNfYmZiX2F1dG9fb3Blbl90ZW1wbGF0ZV9kb25lICkge1xyXG5cdFx0XHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0Ly8gUmVhZCByYXcgcXVlcnkgcGFyYW0uXHJcblx0XHRcdFx0Y29uc3QgaHJlZiA9IFN0cmluZyggd2luZG93LmxvY2F0aW9uICYmIHdpbmRvdy5sb2NhdGlvbi5ocmVmID8gd2luZG93LmxvY2F0aW9uLmhyZWYgOiAnJyApO1xyXG5cdFx0XHRcdGlmICggISBocmVmICkge1xyXG5cdFx0XHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0bGV0IHJhd192YWx1ZSA9ICcnO1xyXG5cclxuXHRcdFx0XHR0cnkge1xyXG5cdFx0XHRcdFx0Y29uc3QgdSAgID0gbmV3IFVSTCggaHJlZiApO1xyXG5cdFx0XHRcdFx0cmF3X3ZhbHVlID0gdS5zZWFyY2hQYXJhbXMuZ2V0KCAnYXV0b19vcGVuX3RlbXBsYXRlJyApIHx8ICcnO1xyXG5cdFx0XHRcdH0gY2F0Y2ggKCBfZTAgKSB7XHJcblx0XHRcdFx0XHQvLyBGYWxsYmFjayBtaW5pbWFsIHBhcnNlciAoc2hvdWxkIHJhcmVseSBoYXBwZW4pLlxyXG5cdFx0XHRcdFx0Y29uc3QgbSAgID0gaHJlZi5tYXRjaCggL1s/Jl1hdXRvX29wZW5fdGVtcGxhdGU9KFteJiNdKikvaSApO1xyXG5cdFx0XHRcdFx0cmF3X3ZhbHVlID0gbSAmJiBtWzFdID8gbVsxXSA6ICcnO1xyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0cmF3X3ZhbHVlID0gU3RyaW5nKCByYXdfdmFsdWUgfHwgJycgKTtcclxuXHJcblx0XHRcdFx0Ly8gVVJMU2VhcmNoUGFyYW1zIHVzdWFsbHkgZGVjb2RlcywgYnV0IHdlIGFsc28gbm9ybWFsaXplIFwiK1wiIC0+IFwiIFwiIGZvciBzYWZldHkuXHJcblx0XHRcdFx0Ly8gSWYgYWxyZWFkeSBkZWNvZGVkLCB0aGlzIGlzIGhhcm1sZXNzLlxyXG5cdFx0XHRcdHJhd192YWx1ZSA9IHJhd192YWx1ZS5yZXBsYWNlKCAvXFwrL2csICcgJyApO1xyXG5cclxuXHRcdFx0XHQvLyBUcnkgZGVjb2RlVVJJQ29tcG9uZW50IChpbiBjYXNlIGZhbGxiYWNrIHBhcnNlciBjYXB0dXJlZCBlbmNvZGVkIHN0cmluZykuXHJcblx0XHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRcdHJhd192YWx1ZSA9IGRlY29kZVVSSUNvbXBvbmVudCggcmF3X3ZhbHVlICk7XHJcblx0XHRcdFx0fSBjYXRjaCAoIF9lMSApIHt9XHJcblxyXG5cdFx0XHRcdC8vIFNhbml0aXplOiByZW1vdmUgY29udHJvbCBjaGFycywgdHJpbSwgY29sbGFwc2Ugc3BhY2VzLlxyXG5cdFx0XHRcdGxldCBzZWFyY2hfa2V5ID0gcmF3X3ZhbHVlXHJcblx0XHRcdFx0XHQucmVwbGFjZSggL1tcXHUwMDAwLVxcdTAwMUZcXHUwMDdGXS9nLCAnICcgKVxyXG5cdFx0XHRcdFx0LnJlcGxhY2UoIC9cXHMrL2csICcgJyApXHJcblx0XHRcdFx0XHQudHJpbSgpO1xyXG5cclxuXHRcdFx0XHQvLyBOb3JtYWxpemUgT1Igc2VwYXJhdG9yIHNvIFVSTCBzZXBhcmF0b3IgXCJeXCIgYmVjb21lcyBVSSBzZXBhcmF0b3IgXCJ8XCIuXHJcblx0XHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRcdGNvbnN0IHNlcCAgICA9IChjZmcgJiYgY2ZnLnRlbXBsYXRlX3NlYXJjaF9vcl9zZXApID8gU3RyaW5nKCBjZmcudGVtcGxhdGVfc2VhcmNoX29yX3NlcCApIDogJ3wnO1xyXG5cdFx0XHRcdFx0Y29uc3QgdXJsU2VwID0gKGNmZyAmJiBjZmcudGVtcGxhdGVfc2VhcmNoX29yX3NlcF91cmwpID8gU3RyaW5nKCBjZmcudGVtcGxhdGVfc2VhcmNoX29yX3NlcF91cmwgKSA6ICdeJztcclxuXHJcblx0XHRcdFx0XHRjb25zdCBlc2NTZXAgICAgPSBTdHJpbmcoIHNlcCApLnJlcGxhY2UoIC9bLiorP14ke30oKXxbXFxdXFxcXF0vZywgJ1xcXFwkJicgKTtcclxuXHRcdFx0XHRcdGNvbnN0IGVzY1VybFNlcCA9IFN0cmluZyggdXJsU2VwICkucmVwbGFjZSggL1suKis/XiR7fSgpfFtcXF1cXFxcXS9nLCAnXFxcXCQmJyApO1xyXG5cclxuXHRcdFx0XHRcdC8vIENvbnZlcnQgVVJMIHNlcGFyYXRvciBpbnRvIFVJIHNlcGFyYXRvci5cclxuXHRcdFx0XHRcdGlmICggdXJsU2VwICYmIHVybFNlcCAhPT0gc2VwICkge1xyXG5cdFx0XHRcdFx0XHRzZWFyY2hfa2V5ID0gc2VhcmNoX2tleS5yZXBsYWNlKCBuZXcgUmVnRXhwKCAnXFxcXHMqJyArIGVzY1VybFNlcCArICdcXFxccyonLCAnZycgKSwgc2VwICk7XHJcblx0XHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdFx0Ly8gTm9ybWFsaXplIFVJIHNlcGFyYXRvci5cclxuXHRcdFx0XHRcdHNlYXJjaF9rZXkgPSBzZWFyY2hfa2V5LnJlcGxhY2UoIG5ldyBSZWdFeHAoICdcXFxccyonICsgZXNjU2VwICsgJ1xcXFxzKicsICdnJyApLCBzZXAgKTtcclxuXHRcdFx0XHRcdHNlYXJjaF9rZXkgPSBzZWFyY2hfa2V5LnJlcGxhY2UoIG5ldyBSZWdFeHAoIGVzY1NlcCArICd7Mix9JywgJ2cnICksIHNlcCApO1xyXG5cdFx0XHRcdFx0c2VhcmNoX2tleSA9IHNlYXJjaF9rZXkucmVwbGFjZSggbmV3IFJlZ0V4cCggJ14nICsgZXNjU2VwICsgJyt8JyArIGVzY1NlcCArICcrJCcsICdnJyApLCAnJyApLnRyaW0oKTtcclxuXHRcdFx0XHR9IGNhdGNoICggX2Vfc2VwICkge31cclxuXHJcblx0XHRcdFx0Ly8gQ2xhbXAgbGVuZ3RoIChhdm9pZCBzaWxseSBVUkxzKS5cclxuXHRcdFx0XHRpZiAoIHNlYXJjaF9rZXkubGVuZ3RoID4gODAgKSB7XHJcblx0XHRcdFx0XHRzZWFyY2hfa2V5ID0gc2VhcmNoX2tleS5zbGljZSggMCwgODAgKS50cmltKCk7XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRpZiAoICEgc2VhcmNoX2tleSApIHtcclxuXHRcdFx0XHRcdHJldHVybiBmYWxzZTtcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdC8vIE1hcmsgYXMgaGFuZGxlZCAod2UgaGF2ZSBhIHJlYWwgdmFsdWUpLlxyXG5cdFx0XHRcdHdpbmRvdy5fX3dwYmNfYmZiX2F1dG9fb3Blbl90ZW1wbGF0ZV9kb25lID0gdHJ1ZTtcclxuXHJcblx0XHRcdFx0Ly8gV2FpdCBmb3IgdGhlIG1vZGFsIGhlbHBlciB0byBleGlzdCAoc2NyaXB0IGxvYWQtb3JkZXIgc2FmZSkuXHJcblx0XHRcdFx0Y29uc3QgcmVhZHkgPSBhd2FpdCB0aGlzLl93YWl0X2Zvcl9hcHBseV90ZW1wbGF0ZV9zZWFyY2hfZm4oIDM1MDAgKTtcclxuXHRcdFx0XHRpZiAoICEgcmVhZHkgKSB7XHJcblx0XHRcdFx0XHQvLyBTaWxlbnQgZmFpbCAob3IgbG9nIGluIGRldikuXHJcblx0XHRcdFx0XHR0cnkge1xyXG5cdFx0XHRcdFx0XHRjb25zb2xlLndhcm4oICdXUEJDIEJGQjogYXBwbHkgdGVtcGxhdGUgbW9kYWwgaGVscGVyIG5vdCByZWFkeSAoYXV0b19vcGVuX3RlbXBsYXRlIHNraXBwZWQpLicgKTtcclxuXHRcdFx0XHRcdH0gY2F0Y2ggKCBfZTIgKSB7fVxyXG5cdFx0XHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0Ly8gT3BlbiBtb2RhbCB3aXRoIHByZWZpbGxlZCBzZWFyY2ggYW5kIHByZXNlbGVjdCB0aGUgZmlyc3Qgbm9uLWJsYW5rIHJlc3VsdC5cblx0XHRcdFx0d2luZG93LndwYmNfYmZiX19tZW51X2Zvcm1zX19hcHBseV90ZW1wbGF0ZV9zZWFyY2goIHNlYXJjaF9rZXksIG51bGwsIHsgYXV0b19zZWxlY3RfZmlyc3RfcmVhbDogdHJ1ZSB9ICk7XG5cclxuXHRcdFx0XHRyZXR1cm4gdHJ1ZTtcclxuXHJcblx0XHRcdH0gY2F0Y2ggKCBfZTMgKSB7XHJcblx0XHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0XHR9XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBXYWl0IHVudGlsIHdwYmNfYmZiX19tZW51X2Zvcm1zX19hcHBseV90ZW1wbGF0ZV9zZWFyY2goKSBleGlzdHMuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtudW1iZXJ9IHRpbWVvdXRfbXNcclxuXHRcdCAqIEByZXR1cm5zIHtQcm9taXNlPGJvb2xlYW4+fVxyXG5cdFx0ICovXHJcblx0XHRfd2FpdF9mb3JfYXBwbHlfdGVtcGxhdGVfc2VhcmNoX2ZuKHRpbWVvdXRfbXMpIHtcclxuXHJcblx0XHRcdHRpbWVvdXRfbXMgPSBwYXJzZUludCggdGltZW91dF9tcyB8fCAwLCAxMCApO1xyXG5cdFx0XHRpZiAoICEgdGltZW91dF9tcyB8fCB0aW1lb3V0X21zIDwgMjAwICkge1xyXG5cdFx0XHRcdHRpbWVvdXRfbXMgPSAyMDA7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdHJldHVybiBuZXcgUHJvbWlzZSggKHJlc29sdmUpID0+IHtcclxuXHJcblx0XHRcdFx0Y29uc3Qgc3RhcnRlZCA9IERhdGUubm93KCk7XHJcblxyXG5cdFx0XHRcdGNvbnN0IGlzX3JlYWR5ID0gKCkgPT4ge1xyXG5cdFx0XHRcdFx0cmV0dXJuICh0eXBlb2Ygd2luZG93LndwYmNfYmZiX19tZW51X2Zvcm1zX19hcHBseV90ZW1wbGF0ZV9zZWFyY2ggPT09ICdmdW5jdGlvbicpO1xyXG5cdFx0XHRcdH07XHJcblxyXG5cdFx0XHRcdGlmICggaXNfcmVhZHkoKSApIHtcclxuXHRcdFx0XHRcdHJldHVybiByZXNvbHZlKCB0cnVlICk7XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRjb25zdCB0ID0gc2V0SW50ZXJ2YWwoICgpID0+IHtcclxuXHJcblx0XHRcdFx0XHRpZiAoIGlzX3JlYWR5KCkgKSB7XHJcblx0XHRcdFx0XHRcdGNsZWFySW50ZXJ2YWwoIHQgKTtcclxuXHRcdFx0XHRcdFx0cmV0dXJuIHJlc29sdmUoIHRydWUgKTtcclxuXHRcdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0XHRpZiAoIChEYXRlLm5vdygpIC0gc3RhcnRlZCkgPiB0aW1lb3V0X21zICkge1xyXG5cdFx0XHRcdFx0XHRjbGVhckludGVydmFsKCB0ICk7XHJcblx0XHRcdFx0XHRcdHJldHVybiByZXNvbHZlKCBmYWxzZSApO1xyXG5cdFx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHR9LCA1MCApO1xyXG5cdFx0XHR9ICk7XHJcblx0XHR9XHJcblx0XHQvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBMb2FkIGEgbW9kdWxlIGFuZCBpbml0aWFsaXplIGl0LlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSB7RnVuY3Rpb259IE1vZHVsZV9DbGFzcyAtIE1vZHVsZSBjbGFzcyByZWZlcmVuY2UuXHJcblx0XHQgKiBAcGFyYW0ge09iamVjdH0gW29wdGlvbnMgPSB7fV0gLSBPcHRpb25hbCBtb2R1bGUgb3B0aW9ucy5cclxuXHRcdCAqIEByZXR1cm5zIHtXUEJDX0JGQl9Nb2R1bGV9XHJcblx0XHQgKi9cclxuXHRcdHVzZV9tb2R1bGUoTW9kdWxlX0NsYXNzLCBvcHRpb25zID0ge30pIHtcclxuXHRcdFx0Y29uc3QgbW9kID0gbmV3IE1vZHVsZV9DbGFzcyggdGhpcywgb3B0aW9ucyApO1xyXG5cdFx0XHRpZiAoIHR5cGVvZiBtb2QuaW5pdCA9PT0gJ2Z1bmN0aW9uJyApIHtcclxuXHRcdFx0XHRtb2QuaW5pdCgpO1xyXG5cdFx0XHR9XHJcblx0XHRcdHRoaXMuX21vZHVsZXMucHVzaCggbW9kICk7XHJcblx0XHRcdHJldHVybiBtb2Q7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBEaXNwb3NlIGFsbCBsaXN0ZW5lcnMsIG9ic2VydmVycywgYW5kIFNvcnRhYmxlIGluc3RhbmNlcyBjcmVhdGVkIGJ5IHRoZSBidWlsZGVyLlxyXG5cdFx0ICpcclxuXHRcdCAqIEByZXR1cm5zIHt2b2lkfVxyXG5cdFx0ICovXHJcblx0XHRkZXN0cm95KCkge1xyXG5cdFx0XHQvLyBNdXRhdGlvbiBvYnNlcnZlci5cclxuXHRcdFx0aWYgKCB0aGlzLl91c2FnZV9vYnNlcnZlciApIHtcclxuXHRcdFx0XHR0cnkge1xyXG5cdFx0XHRcdFx0dGhpcy5fdXNhZ2Vfb2JzZXJ2ZXIuZGlzY29ubmVjdCgpO1xyXG5cdFx0XHRcdH0gY2F0Y2ggKGUpIHt9XHJcblx0XHRcdFx0dGhpcy5fdXNhZ2Vfb2JzZXJ2ZXIgPSBudWxsO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyBQYWdlcyBudW1iZXJpbmcgb2JzZXJ2ZXIuXHJcblx0XHRcdGlmICggdGhpcy5fcGFnZXNfbnVtYmVyaW5nX29ic2VydmVyICkge1xyXG5cdFx0XHRcdHRyeSB7XHJcblx0XHRcdFx0XHR0aGlzLl9wYWdlc19udW1iZXJpbmdfb2JzZXJ2ZXIuZGlzY29ubmVjdCgpO1xyXG5cdFx0XHRcdH0gY2F0Y2ggKCBlICkge31cclxuXHRcdFx0XHR0aGlzLl9wYWdlc19udW1iZXJpbmdfb2JzZXJ2ZXIgPSBudWxsO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyBSZWdpc3RlcmVkIERPTSBsaXN0ZW5lcnMuXHJcblx0XHRcdGlmICggQXJyYXkuaXNBcnJheSggdGhpcy5faGFuZGxlcnMgKSApIHtcclxuXHRcdFx0XHR0aGlzLl9oYW5kbGVycy5mb3JFYWNoKCAoeyB0YXJnZXQsIHR5cGUsIGhhbmRsZXIsIG9wdHMgfSkgPT4ge1xyXG5cdFx0XHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRcdFx0dGFyZ2V0LnJlbW92ZUV2ZW50TGlzdGVuZXIoIHR5cGUsIGhhbmRsZXIsIG9wdHMgKTtcclxuXHRcdFx0XHRcdH0gY2F0Y2ggKGUpIHtcclxuXHRcdFx0XHRcdFx0Ly8gTm8tb3AuXHJcblx0XHRcdFx0XHR9XHJcblx0XHRcdFx0fSApO1xyXG5cdFx0XHRcdHRoaXMuX2hhbmRsZXJzID0gW107XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIFNvcnRhYmxlIGluc3RhbmNlcy5cclxuXHRcdFx0aWYgKCB0aGlzLnNvcnRhYmxlICYmIHR5cGVvZiB0aGlzLnNvcnRhYmxlLmRlc3Ryb3lBbGwgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdFx0dGhpcy5zb3J0YWJsZS5kZXN0cm95QWxsKCk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIERlc3Ryb3kgcmVnaXN0ZXJlZCBtb2R1bGVzLlxyXG5cdFx0XHRpZiAoIEFycmF5LmlzQXJyYXkoIHRoaXMuX21vZHVsZXMgKSApIHtcclxuXHRcdFx0XHRmb3IgKCBjb25zdCBtb2Qgb2YgdGhpcy5fbW9kdWxlcyApIHtcclxuXHRcdFx0XHRcdHRyeSB7XHJcblx0XHRcdFx0XHRcdGlmICggdHlwZW9mIG1vZC5kZXN0cm95ID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdFx0XHRcdG1vZC5kZXN0cm95KCk7XHJcblx0XHRcdFx0XHRcdH1cclxuXHRcdFx0XHRcdH0gY2F0Y2goIGUgKXsgX3dwYmM/LmRldj8uZXJyb3IoICdXUEJDX0Zvcm1fQnVpbGRlciAtIERlc3Ryb3kgcmVnaXN0ZXJlZCBtb2R1bGVzJywgZSApOyB9XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdHRoaXMuX21vZHVsZXMgPSBbXTtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gTGl2ZSByZWdpb24gY2FuIHN0YXkgZm9yIHRoZSBwYWdlIGxpZmV0aW1lOyByZW1vdmUgaWYgeW91IHdhbnQgZnVsbCBjbGVhbnVwLlxyXG5cdFx0XHQvLyBpZiAoIHRoaXMuX2FyaWFfbGl2ZSAmJiB0aGlzLl9hcmlhX2xpdmUucGFyZW50Tm9kZSApIHtcclxuXHRcdFx0Ly8gXHR0aGlzLl9hcmlhX2xpdmUucGFyZW50Tm9kZS5yZW1vdmVDaGlsZCggdGhpcy5fYXJpYV9saXZlICk7XHJcblx0XHRcdC8vIFx0dGhpcy5fYXJpYV9saXZlID0gbnVsbDtcclxuXHRcdFx0Ly8gfVxyXG5cclxuXHRcdFx0Ly8gQ2xlYXIgZ2xvYmFscyB0byBoZWxwIEdDLlxyXG5cdFx0XHR0aGlzLmluc3BlY3RvciA9IG51bGw7XHJcblx0XHRcdHRoaXMucGFnZXNfY29udGFpbmVyID0gbnVsbDtcclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIEluaXRpYWxpemUgU29ydGFibGVKUyBvbiBhIGNvbnRhaW5lciBmb3IgZmllbGRzIG9yIHNlY3Rpb25zLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGNvbnRhaW5lciAtIFRhcmdldCBET00gZWxlbWVudC5cclxuXHRcdCAqIEBwYXJhbSB7RnVuY3Rpb259IFtvbl9hZGRfY2FsbGJhY2tdIC0gT3B0aW9uYWwgY3VzdG9tIGhhbmRsZXIgZm9yIG9uQWRkLlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdGluaXRfc29ydGFibGUoIGNvbnRhaW5lciwgb25fYWRkX2NhbGxiYWNrID0gdGhpcy5oYW5kbGVfb25fYWRkLmJpbmQoIHRoaXMgKSApIHtcclxuXHRcdFx0aWYgKCAhIGNvbnRhaW5lciApIHJldHVybjtcclxuXHRcdFx0aWYgKCB0eXBlb2YgU29ydGFibGUgPT09ICd1bmRlZmluZWQnICkgcmV0dXJuO1xyXG5cdFx0XHQvLyBJZiBjb250YWluZXIgaXMgbm90IGF0dGFjaGVkIHlldCAoZS5nLiwgZnJlc2hseSBjbG9uZWQpLCBkZWZlciB0byBuZXh0IHRpY2suXHJcblx0XHRcdGlmICggISBjb250YWluZXIuaXNDb25uZWN0ZWQgKSB7XHJcblx0XHRcdFx0c2V0VGltZW91dCggKCkgPT4ge1xyXG5cdFx0XHRcdFx0aWYgKCBjb250YWluZXIuaXNDb25uZWN0ZWQgKSB7XHJcblx0XHRcdFx0XHRcdHRoaXMuc29ydGFibGUuZW5zdXJlKCBjb250YWluZXIsICdjYW52YXMnLCB7IG9uQWRkOiBvbl9hZGRfY2FsbGJhY2sgfSApO1xyXG5cdFx0XHRcdFx0fVxyXG5cdFx0XHRcdH0sIDAgKTtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHRcdFx0dGhpcy5zb3J0YWJsZS5lbnN1cmUoIGNvbnRhaW5lciwgJ2NhbnZhcycsIHsgb25BZGQ6IG9uX2FkZF9jYWxsYmFjayB9ICk7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBIYW5kbGVyIHdoZW4gYW4gaXRlbSBpcyBhZGRlZCB2aWEgZHJhZy1hbmQtZHJvcC5cclxuXHRcdCAqIEFwcGxpZXMgdXNhZ2UgbGltaXRzLCBuZXN0aW5nIGNoZWNrcywgYW5kIGJ1aWxkcyBuZXcgZmllbGQgaWYgbmVlZGVkLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSB7T2JqZWN0fSBldnQgLSBTb3J0YWJsZUpTIGV2ZW50IG9iamVjdC5cclxuXHRcdCAqIEByZXR1cm5zIHt2b2lkfVxyXG5cdFx0ICovXHJcblx0XHRoYW5kbGVfb25fYWRkKCBldnQgKSB7XHJcblx0XHRcdGlmICggISBldnQgfHwgISBldnQuaXRlbSB8fCAhIGV2dC50byApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGxldCBlbCA9IGV2dC5pdGVtO1xyXG5cclxuXHRcdFx0Ly8gLS0tIFNlY3Rpb24gcGF0aC4gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXHJcblx0XHRcdGlmICggZWwuY2xhc3NMaXN0LmNvbnRhaW5zKCAnd3BiY19iZmJfX3NlY3Rpb24nICkgKSB7XHJcblx0XHRcdFx0Y29uc3QgbmVzdGluZ19sZXZlbCA9IHRoaXMuZ2V0X25lc3RpbmdfbGV2ZWwoIGVsICk7XHJcblx0XHRcdFx0aWYgKCBuZXN0aW5nX2xldmVsID49IHRoaXMubWF4X25lc3RlZF92YWx1ZSApIHtcclxuXHRcdFx0XHRcdGFsZXJ0KCAnVG9vIG1hbnkgbmVzdGVkIHNlY3Rpb25zLicgKTtcclxuXHRcdFx0XHRcdGVsLnJlbW92ZSgpO1xyXG5cdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0XHR0aGlzLmluaXRfYWxsX25lc3RlZF9zb3J0YWJsZXMoIGVsICk7XHJcblxyXG5cdFx0XHRcdC8vIEVuc3VyZSBVSSBpcyBmdWxseSBpbml0aWFsaXplZCBmb3IgbmV3bHkgcGxhY2VkL21vdmVkIHNlY3Rpb25zLlxyXG5cdFx0XHRcdHRoaXMuYWRkX292ZXJsYXlfdG9vbGJhciggZWwgKTtcclxuXHRcdFx0XHRjb25zdCByb3cgPSBlbC5xdWVyeVNlbGVjdG9yKCAnOnNjb3BlID4gLndwYmNfYmZiX19yb3cnICk7XHJcblx0XHRcdFx0aWYgKCByb3cgKSB7XHJcblx0XHRcdFx0XHR0aGlzLl9yZWJ1aWxkX3Jlc2l6ZXJzX2Zvcl9yb3coIHJvdyApO1xyXG5cdFx0XHRcdFx0dGhpcy5sYXlvdXQuc2V0X2VxdWFsX2Jhc2VzKCByb3csIHRoaXMuY29sX2dhcF9wZXJjZW50ICk7XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHR0aGlzLnVzYWdlLnVwZGF0ZV9wYWxldHRlX3VpKCk7XHJcblxyXG5cdFx0XHRcdHRoaXMuc2VsZWN0X2ZpZWxkKCBlbCwgeyBzY3JvbGxJbnRvVmlldzogdHJ1ZSB9ICk7XHJcblxyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gLS0tIEZpZWxkIHBhdGguIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXHJcblx0XHRcdGNvbnN0IGlzX2Zyb21fcGFsZXR0ZSA9IHRoaXMucGFsZXR0ZV91bHM/LmluY2x1ZGVzPy4oZXZ0LmZyb20pO1xyXG5cdFx0XHRjb25zdCBwYWxldHRlSWQgICAgICAgPSBlbD8uZGF0YXNldD8uaWQ7XHJcblxyXG5cdFx0XHRpZiAoICEgcGFsZXR0ZUlkICkge1xyXG5cdFx0XHRcdGNvbnNvbGUud2FybiggJ0Ryb3BwZWQgZWxlbWVudCBtaXNzaW5nIGRhdGEtaWQuJywgZWwgKTtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGlmICggaXNfZnJvbV9wYWxldHRlICkge1xyXG5cdFx0XHRcdC8vIFJlYWQgZGF0YSBiZWZvcmUgcmVtb3ZpbmcgdGhlIHRlbXBvcmFyeSBjbG9uZS5cclxuXHRcdFx0XHRjb25zdCBmaWVsZF9kYXRhID0gV1BCQ19Gb3JtX0J1aWxkZXJfSGVscGVyLmdldF9hbGxfZGF0YV9hdHRyaWJ1dGVzKCBlbCApO1xyXG5cdFx0XHRcdGNvbnN0IHVzYWdlX2tleSAgPSBmaWVsZF9kYXRhLnVzYWdlX2tleSB8fCBwYWxldHRlSWQ7XHJcblx0XHRcdFx0ZmllbGRfZGF0YS51c2FnZV9rZXkgPSB1c2FnZV9rZXk7XHJcblx0XHRcdFx0aWYgKCAndWlkJyBpbiBmaWVsZF9kYXRhICkge1xyXG5cdFx0XHRcdFx0ZGVsZXRlIGZpZWxkX2RhdGEudWlkOyAgLy8gR3VhcmQ6IG5ldmVyIGNhcnJ5IGEgVUlEIGZyb20gcGFsZXR0ZS9ET00gY2xvbmVzLlxyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0Ly8gUmVtb3ZlIFNvcnRhYmxlJ3MgdGVtcG9yYXJ5IGNsb25lIHNvIGNvdW50cyBhcmUgYWNjdXJhdGUuXHJcblx0XHRcdFx0ZWwucmVtb3ZlKCk7XHJcblxyXG5cdFx0XHRcdC8vIENlbnRyYWxpemVkIHVzYWdlIGdhdGUuXHJcblx0XHRcdFx0aWYgKCAhIHRoaXMudXNhZ2UuZ2F0ZV9vcl9hbGVydCggdXNhZ2Vfa2V5LCB7IGxhYmVsOiBmaWVsZF9kYXRhLmxhYmVsIHx8IHVzYWdlX2tleSB9ICkgKSB7XHJcblx0XHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHQvLyBCdWlsZCBhbmQgaW5zZXJ0IHRoZSByZWFsIGZpZWxkIG5vZGUgYXQgdGhlIGludGVuZGVkIGluZGV4LlxyXG5cdFx0XHRcdGNvbnN0IHJlYnVpbHQgPSB0aGlzLmJ1aWxkX2ZpZWxkKCBmaWVsZF9kYXRhICk7XHJcblx0XHRcdFx0aWYgKCAhIHJlYnVpbHQgKSB7XHJcblx0XHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRjb25zdCBzZWxlY3RvciAgICAgICA9IFNvcnRhYmxlLmdldCggZXZ0LnRvICk/Lm9wdGlvbnM/LmRyYWdnYWJsZSB8fCAnLndwYmNfYmZiX19maWVsZCwgLndwYmNfYmZiX19zZWN0aW9uJztcclxuXHRcdFx0XHRjb25zdCBzY29wZWRTZWxlY3RvciA9IHNlbGVjdG9yLnNwbGl0KCAnLCcgKS5tYXAoIHMgPT4gYDpzY29wZSA+ICR7cy50cmltKCl9YCApLmpvaW4oICcsICcgKTtcclxuXHRcdFx0XHRjb25zdCBkcmFnZ2FibGVzICAgICA9IEFycmF5LmZyb20oIGV2dC50by5xdWVyeVNlbGVjdG9yQWxsKCBzY29wZWRTZWxlY3RvciApICk7XHJcblx0XHRcdFx0Y29uc3QgYmVmb3JlICAgICAgICAgPSBOdW1iZXIuaXNJbnRlZ2VyKCBldnQubmV3SW5kZXggKSA/IChkcmFnZ2FibGVzW2V2dC5uZXdJbmRleF0gPz8gbnVsbCkgOiBudWxsO1xyXG5cclxuXHRcdFx0XHRldnQudG8uaW5zZXJ0QmVmb3JlKCByZWJ1aWx0LCBiZWZvcmUgKTtcclxuXHRcdFx0XHRlbCA9IHJlYnVpbHQ7IC8vIENvbnRpbnVlIHdpdGggdGhlIHVuaWZpZWQgcGF0aCBiZWxvdy5cclxuXHRcdFx0fSBlbHNlIHtcclxuXHRcdFx0XHQvLyBNb3ZpbmcgYW4gZXhpc3RpbmcgZmllbGQgd2l0aGluIHRoZSBjYW52YXMuIE5vIHVzYWdlIGRlbHRhIGhlcmUuXHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIEZpbmFsaXplOiBkZWNvcmF0ZSwgZW1pdCwgaG9vaywgYW5kIHNlbGVjdC5cclxuXHRcdFx0dGhpcy5kZWNvcmF0ZV9maWVsZCggZWwgKTtcclxuXHRcdFx0dGhpcy5fZW1pdF9jb25zdCggV1BCQ19CRkJfRXZlbnRzLkZJRUxEX0FERCwgeyBlbCwgZGF0YTogV1BCQ19Gb3JtX0J1aWxkZXJfSGVscGVyLmdldF9hbGxfZGF0YV9hdHRyaWJ1dGVzKCBlbCApIH0gKTtcclxuXHRcdFx0dGhpcy51c2FnZS51cGRhdGVfcGFsZXR0ZV91aSgpO1xyXG5cdFx0XHR0aGlzLnRyaWdnZXJfZmllbGRfZHJvcF9jYWxsYmFjayggZWwsICdkcm9wJyApO1xyXG5cdFx0XHR0aGlzLnNlbGVjdF9maWVsZCggZWwsIHsgc2Nyb2xsSW50b1ZpZXc6IHRydWUgfSApO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogQ2FsbCBzdGF0aWMgb25fZmllbGRfZHJvcCBtZXRob2QgZm9yIHN1cHBvcnRlZCBmaWVsZCB0eXBlcy5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBmaWVsZF9lbCAtIEZpZWxkIGVsZW1lbnQgdG8gaGFuZGxlLlxyXG5cdFx0ICogQHBhcmFtIHtzdHJpbmd9IGNvbnRleHQgLSBDb250ZXh0IG9mIHRoZSBldmVudDogJ2Ryb3AnIHwgJ2xvYWQnIHwgJ3ByZXZpZXcnLlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdHRyaWdnZXJfZmllbGRfZHJvcF9jYWxsYmFjayggZmllbGRfZWwsIGNvbnRleHQgPSAnZHJvcCcgKSB7XHJcblx0XHRcdGlmICggISBmaWVsZF9lbCB8fCAhIGZpZWxkX2VsLmNsYXNzTGlzdC5jb250YWlucyggJ3dwYmNfYmZiX19maWVsZCcgKSApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGNvbnN0IGZpZWxkX2RhdGEgPSBXUEJDX0Zvcm1fQnVpbGRlcl9IZWxwZXIuZ2V0X2FsbF9kYXRhX2F0dHJpYnV0ZXMoIGZpZWxkX2VsICk7XHJcblxyXG5cdFx0XHRjb25zdCB0eXBlID0gZmllbGRfZGF0YS50eXBlO1xyXG5cclxuXHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRjb25zdCBGaWVsZENsYXNzID0gdGhpcy5fZ2V0UmVuZGVyZXIodHlwZSk7XHJcblx0XHRcdFx0aWYgKCBGaWVsZENsYXNzICYmIHR5cGVvZiBGaWVsZENsYXNzLm9uX2ZpZWxkX2Ryb3AgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdFx0XHRGaWVsZENsYXNzLm9uX2ZpZWxkX2Ryb3AoIGZpZWxkX2RhdGEsIGZpZWxkX2VsLCB7IGNvbnRleHQgfSApO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fSBjYXRjaCAoIGVyciApIHtcclxuXHRcdFx0XHRjb25zb2xlLndhcm4oIGBvbl9maWVsZF9kcm9wIGZhaWxlZCBmb3IgdHlwZSBcIiR7dHlwZX1cIi5gLCBlcnIgKTtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogQ2FsY3VsYXRlIG5lc3RpbmcgZGVwdGggb2YgYSBzZWN0aW9uIGJhc2VkIG9uIHBhcmVudCBoaWVyYXJjaHkuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gc2VjdGlvbl9lbCAtIFRhcmdldCBzZWN0aW9uIGVsZW1lbnQuXHJcblx0XHQgKiBAcmV0dXJucyB7bnVtYmVyfSBOZXN0aW5nIGRlcHRoICgwID0gdG9wLWxldmVsKS5cclxuXHRcdCAqL1xyXG5cdFx0Z2V0X25lc3RpbmdfbGV2ZWwoIHNlY3Rpb25fZWwgKSB7XHJcblx0XHRcdGxldCBsZXZlbCAgPSAwO1xyXG5cdFx0XHRsZXQgcGFyZW50ID0gc2VjdGlvbl9lbC5jbG9zZXN0KCAnLndwYmNfYmZiX19jb2x1bW4nICk7XHJcblxyXG5cdFx0XHR3aGlsZSAoIHBhcmVudCApIHtcclxuXHRcdFx0XHRjb25zdCBvdXRlciA9IHBhcmVudC5jbG9zZXN0KCAnLndwYmNfYmZiX19zZWN0aW9uJyApO1xyXG5cdFx0XHRcdGlmICggISBvdXRlciApIHtcclxuXHRcdFx0XHRcdGJyZWFrO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0XHRsZXZlbCsrO1xyXG5cdFx0XHRcdHBhcmVudCA9IG91dGVyLmNsb3Nlc3QoICcud3BiY19iZmJfX2NvbHVtbicgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm4gbGV2ZWw7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBDcmVhdGUgYSBmaWVsZCBET00gZWxlbWVudCBmcm9tIHN0cnVjdHVyZWQgZGF0YS5cclxuXHRcdCAqIEFwcGxpZXMgbGFiZWwsIHR5cGUsIGRyYWcgaGFuZGxlLCBhbmQgdmlzdWFsIG1vZGUuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtPYmplY3R9IGZpZWxkX2RhdGEgLSBGaWVsZCBwcm9wZXJ0aWVzIChpZCwgdHlwZSwgbGFiZWwsIGV0Yy4pLlxyXG5cdFx0ICogQHJldHVybnMge0hUTUxFbGVtZW50fG51bGx9IEJ1aWx0IGZpZWxkIGVsZW1lbnQsIG9yIG51bGwgb24gZXJyb3IvbGltaXQuXHJcblx0XHQgKi9cclxuXHRcdGJ1aWxkX2ZpZWxkKCBmaWVsZF9kYXRhICkge1xyXG5cdFx0XHRpZiAoICEgZmllbGRfZGF0YSB8fCB0eXBlb2YgZmllbGRfZGF0YSAhPT0gJ29iamVjdCcgKSB7XHJcblx0XHRcdFx0Y29uc29sZS53YXJuKCAnSW52YWxpZCBmaWVsZCBkYXRhOicsIGZpZWxkX2RhdGEgKTtcclxuXHRcdFx0XHRyZXR1cm4gV1BCQ19Gb3JtX0J1aWxkZXJfSGVscGVyLmNyZWF0ZV9lbGVtZW50KCAnZGl2JywgJ3dwYmNfYmZiX19maWVsZCBpcy1pbnZhbGlkJywgJ0ludmFsaWQgZmllbGQnICk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdC8vIERlY2lkZSBhIGRlc2lyZWQgaWQgZmlyc3QgKG1heSBjb21lIGZyb20gdXNlci9wYWxldHRlKS5cclxuXHRcdFx0bGV0IGRlc2lyZWRJZFJhdztcclxuXHRcdFx0aWYgKCAhIGZpZWxkX2RhdGEuaWQgfHwgJycgPT09IFN0cmluZyggZmllbGRfZGF0YS5pZCApLnRyaW0oKSApIHtcclxuXHRcdFx0XHRjb25zdCBiYXNlICAgPSAoZmllbGRfZGF0YS5sYWJlbCA/IFN0cmluZyggZmllbGRfZGF0YS5sYWJlbCApIDogKGZpZWxkX2RhdGEudHlwZSB8fCAnZmllbGQnKSlcclxuXHRcdFx0XHRcdC50b0xvd2VyQ2FzZSgpXHJcblx0XHRcdFx0XHQucmVwbGFjZSggL1teYS16MC05XSsvZywgJy0nIClcclxuXHRcdFx0XHRcdC5yZXBsYWNlKCAvXi0rfC0rJC9nLCAnJyApO1xyXG5cdFx0XHRcdGRlc2lyZWRJZFJhdyA9IGAke2Jhc2UgfHwgJ2ZpZWxkJ30tJHtNYXRoLnJhbmRvbSgpLnRvU3RyaW5nKCAzNiApLnNsaWNlKCAyLCA3ICl9YDtcclxuXHRcdFx0fSBlbHNlIHtcclxuXHRcdFx0XHRkZXNpcmVkSWRSYXcgPSBTdHJpbmcoIGZpZWxkX2RhdGEuaWQgKTtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gU2FuaXRpemUgdGhlIGlkIHRoZSB1c2VyIHByb3ZpZGVkLlxyXG5cdFx0XHRjb25zdCBkZXNpcmVkSWQgPSBXUEJDX0JGQl9TYW5pdGl6ZS5zYW5pdGl6ZV9odG1sX2lkKCBkZXNpcmVkSWRSYXcgKTtcclxuXHJcblx0XHRcdC8vIFVzYWdlIGtleSByZW1haW5zIHN0YWJsZSAocGFsZXR0ZSBzZXRzIHVzYWdlX2tleTsgb3RoZXJ3aXNlIHVzZSAqcmF3KiB1c2VyIGludGVudCkuXHJcblx0XHRcdGxldCB1c2FnZUtleSA9IGZpZWxkX2RhdGEudXNhZ2Vfa2V5IHx8IGZpZWxkX2RhdGEudHlwZSB8fCBkZXNpcmVkSWRSYXc7XHJcblx0XHRcdC8vIE5vcm1hbGl6ZSBjb21tb24gYWxpYXNlcyB0byBwYWxldHRlIGlkcyAoZXh0ZW5kIGFzIG5lZWRlZCkuXHJcblx0XHRcdGlmICggdXNhZ2VLZXkgPT09ICdpbnB1dC10ZXh0JyApIHtcclxuXHRcdFx0XHR1c2FnZUtleSA9ICd0ZXh0JztcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gRW5zdXJlIHRoZSBET00vZGF0YS1pZCB3ZSBhY3R1YWxseSB1c2UgaXMgdW5pcXVlIChwb3N0LXNhbml0aXphdGlvbikuXHJcblx0XHRcdGZpZWxkX2RhdGEuaWQgPSB0aGlzLmlkLmVuc3VyZV91bmlxdWVfZmllbGRfaWQoIGRlc2lyZWRJZCApO1xyXG5cclxuXHRcdFx0Ly8gRW5zdXJlIG5hbWUgZXhpc3RzLCBzYW5pdGl6ZWQsIGFuZCB1bmlxdWUuXHJcblx0XHRcdGxldCBkZXNpcmVkTmFtZSA9IChmaWVsZF9kYXRhLm5hbWUgIT0gbnVsbCkgPyBmaWVsZF9kYXRhLm5hbWUgOiBmaWVsZF9kYXRhLmlkO1xyXG5cdFx0XHRkZXNpcmVkTmFtZSAgICAgPSBXUEJDX0JGQl9TYW5pdGl6ZS5zYW5pdGl6ZV9odG1sX25hbWUoIGRlc2lyZWROYW1lICk7XHJcblx0XHRcdGZpZWxkX2RhdGEubmFtZSA9IHRoaXMuaWQuZW5zdXJlX3VuaXF1ZV9maWVsZF9uYW1lKCBkZXNpcmVkTmFtZSApO1xyXG5cclxuXHRcdFx0Ly8gQ2hlY2sgdXNhZ2UgY291bnQuXHJcblx0XHRcdGlmICggISB0aGlzLnVzYWdlLmlzX3VzYWdlX29rKCB1c2FnZUtleSApICkge1xyXG5cdFx0XHRcdGNvbnNvbGUud2FybiggYEZpZWxkIFwiJHt1c2FnZUtleX1cIiBza2lwcGVkIOKAkyBleGNlZWRzIHVzYWdlIGxpbWl0LmAgKTtcclxuXHRcdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Y29uc3QgZWwgID0gV1BCQ19Gb3JtX0J1aWxkZXJfSGVscGVyLmNyZWF0ZV9lbGVtZW50KCAnZGl2JywgJ3dwYmNfYmZiX19maWVsZCcgKTtcclxuXHRcdFx0Ly8gT25seSB0aGlzIGJ1aWxkZXIgVUlEIChkbyBOT1QgYWxsb3cgb3ZlcnJpZGVzIGZyb20gaW5jb21pbmcgZGF0YSkuXHJcblx0XHRcdGNvbnN0IHVpZCA9IHRoaXMuX2dlbmVyYXRlX3VpZCggJ2YnICk7XHJcblx0XHRcdGVsLnNldEF0dHJpYnV0ZSggJ2RhdGEtdWlkJywgdWlkICk7XHJcblx0XHRcdC8vIERyb3AgYW55IHVwc3RyZWFtIHVpZCBzbyBzZXRfZGF0YV9hdHRyaWJ1dGVzIGNhbuKAmXQgY2xvYmJlciBvdXJzLlxyXG5cdFx0XHRjb25zdCB7IHVpZDogX2Rpc2NhcmRVaWQsIC4uLnNhZmVEYXRhIH0gPSAoZmllbGRfZGF0YSB8fCB7fSk7XHJcblx0XHRcdFdQQkNfRm9ybV9CdWlsZGVyX0hlbHBlci5zZXRfZGF0YV9hdHRyaWJ1dGVzKCBlbCwgeyAuLi5zYWZlRGF0YSwgdXNhZ2Vfa2V5OiB1c2FnZUtleSB9ICk7XHJcblxyXG5cdFx0XHQvLyByZWZsZWN0IG1pbiB3aWR0aCAocHVyZWx5IHZpc3VhbDsgcmVzaXppbmcgZW5mb3JjZW1lbnQgaGFwcGVucyBpbiB0aGUgcmVzaXplcikuXHJcblx0XHRcdGNvbnN0IG1pbl9yYXcgPSBTdHJpbmcoIGZpZWxkX2RhdGEubWluX3dpZHRoIHx8ICcnICkudHJpbSgpO1xyXG5cdFx0XHRpZiAoIG1pbl9yYXcgKSB7XHJcblx0XHRcdFx0Ly8gbGV0IENTUyBkbyB0aGUgcGFyc2luZzogc3VwcG9ydHMgcHgsICUsIHJlbSwgZXRjLlxyXG5cdFx0XHRcdGVsLnN0eWxlLm1pbldpZHRoID0gbWluX3JhdztcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0ZWwuaW5uZXJIVE1MID0gV1BCQ19Gb3JtX0J1aWxkZXJfSGVscGVyLnJlbmRlcl9maWVsZF9pbm5lcl9odG1sKCBmaWVsZF9kYXRhICk7XHJcblx0XHRcdHRoaXMuZGVjb3JhdGVfZmllbGQoIGVsICk7XHJcblxyXG5cdFx0XHRyZXR1cm4gZWw7XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBFbmhhbmNlIGEgZmllbGQgZWxlbWVudCB3aXRoIGRyYWcgaGFuZGxlLCBkZWxldGUsIG1vdmUgYnV0dG9ucywgb3IgcHJldmlldy5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBmaWVsZF9lbCAtIFRhcmdldCBmaWVsZCBlbGVtZW50LlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdGRlY29yYXRlX2ZpZWxkKCBmaWVsZF9lbCApIHtcclxuXHRcdFx0aWYgKCAhIGZpZWxkX2VsIHx8IGZpZWxkX2VsLmNsYXNzTGlzdC5jb250YWlucyggJ3dwYmNfYmZiX19zZWN0aW9uJyApICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0ZmllbGRfZWwuY2xhc3NMaXN0LmFkZCggJ3dwYmNfYmZiX19maWVsZCcgKTtcclxuXHRcdFx0ZmllbGRfZWwuY2xhc3NMaXN0LmFkZCggJ3dwYmNfYmZiX19kcmFnLWFueXdoZXJlJyApOyAvLyBMZXRzIGdyYWIgdGhlIGZpZWxkIGNhcmQgaXRzZWxmIHRvIGRyYWcgKG91dHNpZGUgb2Ygb3ZlcmxheSAvIGlucHV0cykuXHJcblxyXG5cdFx0XHQvLyBSZW5kZXIuXHJcblx0XHRcdGlmICggdGhpcy5wcmV2aWV3X21vZGUgKSB7XHJcblx0XHRcdFx0dGhpcy5yZW5kZXJfcHJldmlldyggZmllbGRfZWwgKTtcclxuXHRcdFx0fSBlbHNlIHtcclxuXHRcdFx0XHR0aGlzLmFkZF9vdmVybGF5X3Rvb2xiYXIoIGZpZWxkX2VsICk7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIEFkZCBvdmVybGF5IHRvb2xiYXIgdG8gYSBmaWVsZC9zZWN0aW9uLlxyXG5cdFx0ICpcclxuXHRcdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGZpZWxkX2VsIC0gRmllbGQgb3Igc2VjdGlvbiBlbGVtZW50LlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdGFkZF9vdmVybGF5X3Rvb2xiYXIoZmllbGRfZWwpIHtcclxuXHRcdFx0V1BCQ19CRkJfT3ZlcmxheS5lbnN1cmUoIHRoaXMsIGZpZWxkX2VsICk7XHJcblxyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogUmVuZGVyIGEgc2ltcGxpZmllZCB2aXN1YWwgcmVwcmVzZW50YXRpb24gb2YgYSBmaWVsZCAoUHJldmlldyBNb2RlKS5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBmaWVsZF9lbCAtIFRhcmdldCBmaWVsZCBlbGVtZW50LlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdHJlbmRlcl9wcmV2aWV3KCBmaWVsZF9lbCApIHtcclxuXHRcdFx0aWYgKCAhIGZpZWxkX2VsIHx8ICEgdGhpcy5wcmV2aWV3X21vZGUgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRjb25zdCBkYXRhICAgICAgICAgICAgID0gV1BCQ19Gb3JtX0J1aWxkZXJfSGVscGVyLmdldF9hbGxfZGF0YV9hdHRyaWJ1dGVzKCBmaWVsZF9lbCApO1xyXG5cdFx0XHRjb25zdCB0eXBlICAgICAgICAgICAgID0gZGF0YS50eXBlO1xyXG5cdFx0XHRjb25zdCBpZCAgICAgICAgICAgICAgID0gZGF0YS5pZCB8fCAnJztcclxuXHRcdFx0Y29uc3QgaGFzRXhwbGljaXRMYWJlbCA9IE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbCggZGF0YSwgJ2xhYmVsJyApO1xyXG5cdFx0XHQvLyBjb25zdCBsYWJlbCAgICAgICAgICAgID0gaGFzRXhwbGljaXRMYWJlbCA/IGRhdGEubGFiZWwgOiBpZDsgLy8uXHJcblxyXG5cdFx0XHR0cnkge1xyXG5cdFx0XHRcdGNvbnN0IFIgPSB0aGlzLl9nZXRSZW5kZXJlciggdHlwZSApO1xyXG5cdFx0XHRcdGlmICggUiAmJiB0eXBlb2YgUi5yZW5kZXIgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdFx0XHRjb25zdCBjdHggPSB7XHJcblx0XHRcdFx0XHRcdG1vZGUgICA6ICdwcmV2aWV3JyxcclxuXHRcdFx0XHRcdFx0YnVpbGRlcjogdGhpcyxcclxuXHRcdFx0XHRcdFx0dHBsICAgIDogKGlkKSA9PiAod2luZG93LndwICYmIHdwLnRlbXBsYXRlID8gd3AudGVtcGxhdGUoIGlkICkgOiBudWxsKSxcclxuXHRcdFx0XHRcdFx0c2FuaXQgIDogV1BCQ19CRkJfU2FuaXRpemVcclxuXHRcdFx0XHRcdH07XHJcblx0XHRcdFx0XHQvLyBSZW5kZXJlciBpcyByZXNwb25zaWJsZSBmb3Igd3JpdGluZyB0byBmaWVsZF9lbC5pbm5lckhUTUwuXHJcblx0XHRcdFx0XHRSLnJlbmRlciggZmllbGRfZWwsIGRhdGEsIGN0eCApO1xyXG5cclxuXHRcdFx0XHRcdGZpZWxkX2VsLmNsYXNzTGlzdC5hZGQoICd3cGJjX2JmYl9fcHJldmlldy1yZW5kZXJlZCcgKTtcclxuXHRcdFx0XHR9IGVsc2Uge1xyXG5cdFx0XHRcdFx0aWYgKCB0eXBlICkge1xyXG5cdFx0XHRcdFx0XHQvLyBjb25zb2xlLndhcm4oIGBObyByZW5kZXJlciBmb3VuZCBmb3IgZmllbGQgdHlwZTogJHt0eXBlfS5gICk7XHJcblx0XHRcdFx0XHRcdHcuX3dwYmM/LmRldj8ub25jZSggJ3JlbmRlcl9wcmV2aWV3JywgYE5vIHJlbmRlcmVyIGZvdW5kIGZvciBmaWVsZCB0eXBlOiAke3R5cGV9LmAsIFIgKTtcclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHRcdGZpZWxkX2VsLmlubmVySFRNTCA9IFdQQkNfRm9ybV9CdWlsZGVyX0hlbHBlci5yZW5kZXJfZmllbGRfaW5uZXJfaHRtbCggZGF0YSApO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fSBjYXRjaCAoIGVyciApIHtcclxuXHRcdFx0XHRjb25zb2xlLmVycm9yKCAnUmVuZGVyZXIgZXJyb3IuJywgZXJyICk7XHJcblxyXG5cdFx0XHRcdGZpZWxkX2VsLmlubmVySFRNTCA9IFdQQkNfRm9ybV9CdWlsZGVyX0hlbHBlci5yZW5kZXJfZmllbGRfaW5uZXJfaHRtbCggZGF0YSApO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHR0aGlzLmFkZF9vdmVybGF5X3Rvb2xiYXIoIGZpZWxkX2VsICk7XHJcblxyXG5cclxuXHRcdFx0Ly8gT3B0aW9uYWwgaG9vayBhZnRlciBET00gaXMgaW4gcGxhY2UuXHJcblx0XHRcdHRyeSB7XHJcblx0XHRcdFx0Y29uc3QgUiA9IHRoaXMuX2dldFJlbmRlcmVyKCB0eXBlICk7XHJcblx0XHRcdFx0Ly8gTmV3IGNvbnRyYWN0OiBwcmVmZXIgaHlkcmF0ZSgpOyBmYWxsIGJhY2sgdG8gbGVnYWN5IGFmdGVyX3JlbmRlciBpZiBwcmVzZW50LlxyXG5cdFx0XHRcdGlmICggUiAmJiB0eXBlb2YgUi5oeWRyYXRlID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdFx0Ui5oeWRyYXRlKCBmaWVsZF9lbCwgZGF0YSwge1xyXG5cdFx0XHRcdFx0XHRtb2RlICAgOiAncHJldmlldycsXHJcblx0XHRcdFx0XHRcdGJ1aWxkZXI6IHRoaXMsXHJcblx0XHRcdFx0XHRcdHRwbCAgICA6IChpZCkgPT4gKHdpbmRvdy53cCAmJiB3cC50ZW1wbGF0ZSA/IHdwLnRlbXBsYXRlKCBpZCApIDogbnVsbCksXHJcblx0XHRcdFx0XHRcdHNhbml0ICA6IFdQQkNfQkZCX1Nhbml0aXplXHJcblx0XHRcdFx0XHR9ICk7XHJcblx0XHRcdFx0fSBlbHNlIGlmICggUiAmJiB0eXBlb2YgUi5hZnRlcl9yZW5kZXIgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdFx0XHRSLmFmdGVyX3JlbmRlciggZGF0YSwgZmllbGRfZWwgKTsgLy8gbGVnYWN5IGNvbXBhdGliaWxpdHkuXHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9IGNhdGNoICggZXJyMiApIHtcclxuXHRcdFx0XHRjb25zb2xlLndhcm4oICdhZnRlcl9yZW5kZXIgaG9vayBmYWlsZWQuJywgZXJyMiApO1xyXG5cdFx0XHR9XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBNb3ZlIGFuIGVsZW1lbnQgKGZpZWxkL3NlY3Rpb24pIHVwIG9yIGRvd24gaW4gaXRzIHBhcmVudCBjb250YWluZXIuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gZWwgLSBUYXJnZXQgZWxlbWVudCB0byBtb3ZlLlxyXG5cdFx0ICogQHBhcmFtIHtzdHJpbmd9IGRpcmVjdGlvbiAtICd1cCcgb3IgJ2Rvd24nLlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdG1vdmVfaXRlbSggZWwsIGRpcmVjdGlvbiApIHtcclxuXHRcdFx0Y29uc3QgY29udGFpbmVyID0gZWw/LnBhcmVudEVsZW1lbnQ7XHJcblx0XHRcdGlmICggISBjb250YWluZXIgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRjb25zdCBzaWJsaW5ncyA9IEFycmF5LmZyb20oIGNvbnRhaW5lci5jaGlsZHJlbiApLmZpbHRlciggKCBjaGlsZCApID0+XHJcblx0XHRcdFx0Y2hpbGQuY2xhc3NMaXN0LmNvbnRhaW5zKCAnd3BiY19iZmJfX2ZpZWxkJyApIHx8IGNoaWxkLmNsYXNzTGlzdC5jb250YWlucyggJ3dwYmNfYmZiX19zZWN0aW9uJyApXHJcblx0XHRcdCk7XHJcblxyXG5cdFx0XHRjb25zdCBjdXJyZW50X2luZGV4ID0gc2libGluZ3MuaW5kZXhPZiggZWwgKTtcclxuXHRcdFx0aWYgKCBjdXJyZW50X2luZGV4ID09PSAtMSApIHtcclxuXHRcdFx0IHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Y29uc3QgbmV3X2luZGV4ID0gZGlyZWN0aW9uID09PSAndXAnID8gY3VycmVudF9pbmRleCAtIDEgOiBjdXJyZW50X2luZGV4ICsgMTtcclxuXHRcdFx0aWYgKCBuZXdfaW5kZXggPCAwIHx8IG5ld19pbmRleCA+PSBzaWJsaW5ncy5sZW5ndGggKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRjb25zdCByZWZlcmVuY2Vfbm9kZSA9IHNpYmxpbmdzW25ld19pbmRleF07XHJcblx0XHRcdGlmICggZGlyZWN0aW9uID09PSAndXAnICkge1xyXG5cdFx0XHRcdGNvbnRhaW5lci5pbnNlcnRCZWZvcmUoIGVsLCByZWZlcmVuY2Vfbm9kZSApO1xyXG5cdFx0XHR9XHJcblx0XHRcdGlmICggZGlyZWN0aW9uID09PSAnZG93bicgKSB7XHJcblx0XHRcdFx0Y29udGFpbmVyLmluc2VydEJlZm9yZSggZWwsIHJlZmVyZW5jZV9ub2RlLm5leHRTaWJsaW5nICk7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIFNldCB0aGUgbnVtYmVyIG9mIGNvbHVtbnMgZm9yIGEgZ2l2ZW4gc2VjdGlvbiBlbGVtZW50LlxyXG5cdFx0ICpcclxuXHRcdCAqIC0gSW5jcmVhc2luZzogYXBwZW5kcyBuZXcgZW1wdHkgY29sdW1ucyBhbmQgcmVzaXplcnMsIChyZSlpbml0cyBTb3J0YWJsZSwgYW5kIGVxdWFsaXplcyB3aWR0aHMuXHJcblx0XHQgKiAtIERlY3JlYXNpbmc6IG1vdmVzIGNoaWxkcmVuIG9mIHJlbW92ZWQgY29sdW1ucyBpbnRvIHRoZSBwcmV2aW91cyBjb2x1bW4sIHJlbW92ZXMgY29sdW1ucy9yZXNpemVycyxcclxuXHRcdCAqIHJlZnJlc2hlcyBTb3J0YWJsZSwgYW5kIGVxdWFsaXplcyB3aWR0aHMuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gc2VjdGlvbl9lbCAtIFRoZSAud3BiY19iZmJfX3NlY3Rpb24gZWxlbWVudCB0byBtdXRhdGUuXHJcblx0XHQgKiBAcGFyYW0ge251bWJlcn0gbmV3X2NvdW50X3JhdyAtIERlc2lyZWQgY29sdW1uIGNvdW50LlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdHNldF9zZWN0aW9uX2NvbHVtbnMoIHNlY3Rpb25fZWwsIG5ld19jb3VudF9yYXcgKSB7XHJcblx0XHRcdGlmICggISBzZWN0aW9uX2VsIHx8ICEgc2VjdGlvbl9lbC5jbGFzc0xpc3QuY29udGFpbnMoICd3cGJjX2JmYl9fc2VjdGlvbicgKSApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGNvbnN0IHJvdyA9IHNlY3Rpb25fZWwucXVlcnlTZWxlY3RvciggJzpzY29wZSA+IC53cGJjX2JmYl9fcm93JyApO1xyXG5cdFx0XHRpZiAoICEgcm93ICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gTm9ybWFsaXplIGFuZCBjbGFtcCBjb3VudCAoc3VwcG9ydHMgMS4uNDsgZXh0ZW5kIGlmIG5lZWRlZCkuXHJcblx0XHRcdGNvbnN0IG9sZF9jb2xzID0gdGhpcy5fZ2V0X3Jvd19jb2xzKCByb3cgKTtcclxuXHRcdFx0Y29uc3QgY3VycmVudCAgPSBvbGRfY29scy5sZW5ndGggfHwgMTtcclxuXHRcdFx0Y29uc3QgbWluX2MgICAgPSAxO1xyXG5cdFx0XHRjb25zdCBtYXhfYyAgICA9IDQ7XHJcblx0XHRcdGNvbnN0IHRhcmdldCAgID0gTWF0aC5tYXgoIG1pbl9jLCBNYXRoLm1pbiggbWF4X2MsIHBhcnNlSW50KCBuZXdfY291bnRfcmF3LCAxMCApIHx8IGN1cnJlbnQgKSApO1xyXG5cclxuXHRcdFx0aWYgKCB0YXJnZXQgPT09IGN1cnJlbnQgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cclxuXHJcblx0XHRcdC8vIEluY3JlYXNpbmcgY29sdW1ucyAtPiBhcHBlbmQgbmV3IGNvbHVtbnMgYXQgdGhlIGVuZC5cclxuXHRcdFx0aWYgKCB0YXJnZXQgPiBjdXJyZW50ICkge1xyXG5cdFx0XHRcdGZvciAoIGxldCBpID0gY3VycmVudDsgaSA8IHRhcmdldDsgaSsrICkge1xyXG5cclxuXHRcdFx0XHRcdC8vIFRPRE8gRklYOiByZW1vdmUgc3RyYXkgXCJ3cGJjX19maWVsZFwiIGNsYXNzOyBrZWVwIGNhbm9uaWNhbCBjb2x1bW4gY2xhc3Mgb25seS4gRm9yIG5vdyBpdCBpcyByZXF1aXJlZC5cclxuXHRcdFx0XHRcdGNvbnN0IGNvbCA9IFdQQkNfRm9ybV9CdWlsZGVyX0hlbHBlci5jcmVhdGVfZWxlbWVudCggJ2RpdicsICd3cGJjX2JmYl9fY29sdW1uIHdwYmNfX2ZpZWxkJyApO1xyXG5cdFx0XHRcdFx0Ly8gR2l2ZSBpdCBzb21lIGluaXRpYWwgYmFzaXM7IHdpbGwgYmUgbm9ybWFsaXplZCBhZnRlci5cclxuXHRcdFx0XHRcdGNvbC5zdHlsZS5mbGV4QmFzaXMgPSAoIDEwMCAvIHRhcmdldCApICsgJyUnO1xyXG5cdFx0XHRcdFx0Ly8gTWFrZSB0aGlzIGNvbHVtbiBhIGRyb3AgdGFyZ2V0LlxyXG5cdFx0XHRcdFx0dGhpcy5pbml0X3NvcnRhYmxlPy4oIGNvbCApO1xyXG5cdFx0XHRcdFx0cm93LmFwcGVuZENoaWxkKCBjb2wgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdFx0dGhpcy5fcmVidWlsZF9yZXNpemVyc19mb3Jfcm93KHJvdyk7XHJcblx0XHRcdFx0Ly8gRXF1YWxpemUgd2lkdGhzIGNvbnNpZGVyaW5nIGdhcC5cclxuXHRcdFx0XHR0aGlzLmxheW91dC5zZXRfZXF1YWxfYmFzZXMoIHJvdywgdGhpcy5jb2xfZ2FwX3BlcmNlbnQgKTtcclxuXHJcblx0XHRcdFx0Ly8gT3ZlcmxheTogZW5zdXJlIHRoZSBsYXlvdXQgcHJlc2V0IGNoaXBzIGFyZSBwcmVzZW50IGZvciA+MSBjb2x1bW5zLlxyXG5cdFx0XHRcdHRoaXMuYWRkX292ZXJsYXlfdG9vbGJhciggc2VjdGlvbl9lbCApO1xyXG5cclxuXHRcdFx0XHQvLyBOb3RpZnkgbGlzdGVuZXJzIChlLmcuLCBNaW4tV2lkdGggR3VhcmQpIHRoYXQgc3RydWN0dXJlIGNoYW5nZWQuXHJcblx0XHRcdFx0dGhpcy5idXMuZW1pdCggV1BCQ19CRkJfRXZlbnRzLlNUUlVDVFVSRV9DSEFOR0UsIHsgc291cmNlIDogJ2NvbHVtbnMtY2hhbmdlJywgc2VjdGlvbjogc2VjdGlvbl9lbCwgY291bnQgIDogdGFyZ2V0IH0gKTtcclxuXHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyBEZWNyZWFzaW5nIGNvbHVtbnMgLT4gbWVyZ2UgY29udGVudHMgb2YgdHJhaWxpbmcgY29sdW1ucyBpbnRvIHRoZSBwcmV2aW91cyBvbmUsIHRoZW4gcmVtb3ZlLlxyXG5cdFx0XHRpZiAoIHRhcmdldCA8IGN1cnJlbnQgKSB7XHJcblx0XHRcdFx0Ly8gV2XigJlsbCBhbHdheXMgcmVtb3ZlIGZyb20gdGhlIGVuZCBkb3duIHRvIHRoZSB0YXJnZXQgY291bnQsXHJcblx0XHRcdFx0Ly8gbW92aW5nIGFsbCBjaGlsZHJlbiBvZiB0aGUgbGFzdCBjb2x1bW4gaW50byB0aGUgcHJldmlvdXMgY29sdW1uLlxyXG5cdFx0XHRcdGZvciAoIGxldCBpID0gY3VycmVudDsgaSA+IHRhcmdldDsgaS0tICkge1xyXG5cdFx0XHRcdFx0Ly8gUmVjb21wdXRlIGN1cnJlbnQgbGlzdCBlYWNoIGl0ZXJhdGlvbi5cclxuXHRcdFx0XHRcdGNvbnN0IGNvbHNfbm93ID0gdGhpcy5fZ2V0X3Jvd19jb2xzKCByb3cgKTtcclxuXHRcdFx0XHRcdGNvbnN0IGxhc3QgICAgID0gY29sc19ub3dbIGNvbHNfbm93Lmxlbmd0aCAtIDEgXTtcclxuXHRcdFx0XHRcdGNvbnN0IHByZXYgICAgID0gY29sc19ub3dbIGNvbHNfbm93Lmxlbmd0aCAtIDIgXSB8fCBudWxsO1xyXG5cclxuXHRcdFx0XHRcdGlmICggbGFzdCAmJiBwcmV2ICkge1xyXG5cdFx0XHRcdFx0XHQvLyBNb3ZlIGNoaWxkcmVuIChzZWN0aW9ucyBvciBmaWVsZHMpIHRvIHByZXZpb3VzIGNvbHVtbi5cclxuXHRcdFx0XHRcdFx0d2hpbGUgKCBsYXN0LmZpcnN0Q2hpbGQgKSB7XHJcblx0XHRcdFx0XHRcdFx0cHJldi5hcHBlbmRDaGlsZCggbGFzdC5maXJzdENoaWxkICk7XHJcblx0XHRcdFx0XHRcdH1cclxuXHRcdFx0XHRcdFx0Ly8gUmVtb3ZlIGxhc3QgY29sdW1uLlxyXG5cdFx0XHRcdFx0XHRsYXN0LnJlbW92ZSgpO1xyXG5cdFx0XHRcdFx0fVxyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0Ly8gUmVidWlsZCByZXNpemVycyBhbmQgcmVmcmVzaCBTb3J0YWJsZSBvbiB0aGUgc3Vydml2aW5nIGNvbHVtbnMuXHJcblx0XHRcdFx0dGhpcy5fcmVidWlsZF9yZXNpemVyc19mb3Jfcm93KHJvdyk7XHJcblxyXG5cdFx0XHRcdHRoaXMuX2dldF9yb3dfY29scyggcm93ICkuZm9yRWFjaCggY29sID0+IHtcclxuXHRcdFx0XHRcdC8vIElmIFNvcnRhYmxlIG1pc3NpbmcsIGluaXQ7IGlmIHByZXNlbnQsIGRvIG5vdGhpbmcgKFNvcnRhYmxlLmdldCByZXR1cm5zIGluc3RhbmNlKS5cclxuXHRcdFx0XHRcdGlmICggdHlwZW9mIFNvcnRhYmxlICE9PSAndW5kZWZpbmVkJyAmJiAhU29ydGFibGUuZ2V0Py4oIGNvbCApICkge1xyXG5cdFx0XHRcdFx0XHR0aGlzLmluaXRfc29ydGFibGU/LiggY29sICk7XHJcblx0XHRcdFx0XHR9XHJcblx0XHRcdFx0fSApO1xyXG5cclxuXHRcdFx0XHQvLyBOb3JtYWxpemUgd2lkdGhzLlxyXG5cdFx0XHRcdGNvbnN0IGNvbXB1dGVkID0gdGhpcy5sYXlvdXQuY29tcHV0ZV9lZmZlY3RpdmVfYmFzZXNfZnJvbV9yb3coIHJvdywgdGhpcy5jb2xfZ2FwX3BlcmNlbnQgKTtcclxuXHRcdFx0XHR0aGlzLmxheW91dC5hcHBseV9iYXNlc190b19yb3coIHJvdywgY29tcHV0ZWQuYmFzZXMgKTtcclxuXHJcblx0XHRcdFx0Ly8gT3ZlcmxheTogaGlkZSBsYXlvdXQgcHJlc2V0cyBpZiBzaW5nbGUtY29sdW1uIG5vdzsgZW5zdXJlIHRvb2xiYXIgcmUtY2hlY2tzLlxyXG5cdFx0XHRcdHRoaXMuYWRkX292ZXJsYXlfdG9vbGJhciggc2VjdGlvbl9lbCApO1xyXG5cclxuXHRcdFx0XHQvLyBOb3RpZnkgbGlzdGVuZXJzIChlLmcuLCBNaW4tV2lkdGggR3VhcmQpIHRoYXQgc3RydWN0dXJlIGNoYW5nZWQuXHJcblx0XHRcdFx0dGhpcy5idXMuZW1pdCggV1BCQ19CRkJfRXZlbnRzLlNUUlVDVFVSRV9DSEFOR0UsIHsgc291cmNlIDogJ2NvbHVtbnMtY2hhbmdlJywgc2VjdGlvbjogc2VjdGlvbl9lbCwgY291bnQgIDogdGFyZ2V0IH0gKTtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIFB1YmxpYyBBUEk6IHNldCBwcmV2aWV3IG1vZGUgYW5kIChvcHRpb25hbGx5KSByZWJ1aWxkIHRoZSBjYW52YXMuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtib29sZWFufSBlbmFibGVkXHJcblx0XHQgKiBAcGFyYW0ge09iamVjdH0gIFtvcHRzXVxyXG5cdFx0ICogQHBhcmFtIHtib29sZWFufSBbb3B0cy5yZWJ1aWxkPXRydWVdXHJcblx0XHQgKiBAcGFyYW0ge2Jvb2xlYW59IFtvcHRzLnJlaW5pdD10cnVlXVxyXG5cdFx0ICogQHBhcmFtIHtzdHJpbmd9ICBbb3B0cy5zb3VyY2U9J3NldHRpbmdzJ11cclxuXHRcdCAqL1xyXG5cdFx0c2V0X3ByZXZpZXdfbW9kZShlbmFibGVkLCBvcHRzID0ge30pIHtcclxuXHJcblx0XHRcdGNvbnN0IG5leHQgICAgPSAhIWVuYWJsZWQ7XHJcblx0XHRcdGNvbnN0IHJlYnVpbGQgPSAob3B0cy5yZWJ1aWxkICE9PSBmYWxzZSk7XHJcblx0XHRcdGNvbnN0IHJlaW5pdCAgPSAob3B0cy5yZWluaXQgIT09IGZhbHNlKTtcclxuXHJcblx0XHRcdGlmICggbmV4dCA9PT0gdGhpcy5wcmV2aWV3X21vZGUgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHR0aGlzLnByZXZpZXdfbW9kZSA9IG5leHQ7XHJcblxyXG5cdFx0XHQvLyBSZWJ1aWxkIERPTSBzbyBmaWVsZHMvc2VjdGlvbnMgcmVuZGVyIGFjY29yZGluZyB0byB0aGUgbmV3IG1vZGUuXHJcblx0XHRcdGlmICggcmVidWlsZCApIHtcclxuXHRcdFx0XHR0aGlzLmxvYWRfc2F2ZWRfc3RydWN0dXJlKCB0aGlzLmdldF9zdHJ1Y3R1cmUoKSwgeyBkZWZlcklmVHlwaW5nOiB0cnVlIH0gKTtcclxuXHJcblx0XHRcdFx0Ly8gU29tZSByZW5kZXJlcnMgcmVseSBvbiBvbl9maWVsZF9kcm9wIGhvb2tzIHRvIChyZSl3aXJlIHRoZW1zZWx2ZXMuXHJcblx0XHRcdFx0aWYgKCByZWluaXQgKSB7XHJcblx0XHRcdFx0XHR0aGlzLl9yZWluaXRfYWxsX2ZpZWxkcyggJ3ByZXZpZXcnICk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyBPcHRpb25hbCBldmVudCAoc2FmZSBmYWxsYmFjayBzdHJpbmcgaWYgY29uc3RhbnQgZG9lc24ndCBleGlzdCkuXHJcblx0XHRcdHRyeSB7XHJcblx0XHRcdFx0Y29uc3QgZXYgPSAod2luZG93LldQQkNfQkZCX0NvcmU/LldQQkNfQkZCX0V2ZW50cz8uUFJFVklFV19NT0RFX0NIQU5HRSkgfHwgJ3dwYmM6YmZiOnByZXZpZXctbW9kZS1jaGFuZ2UnO1xyXG5cdFx0XHRcdHRoaXMuYnVzPy5lbWl0Py4oIGV2LCB7IGVuYWJsZWQ6IG5leHQsIHNvdXJjZTogb3B0cy5zb3VyY2UgfHwgJ2J1aWxkZXInIH0gKTtcclxuXHRcdFx0fSBjYXRjaCAoIF8gKSB7fVxyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogUHVibGljIEFQSTogcmVmcmVzaCBjYW52YXMgcHJldmlld3Mgd2l0aG91dCBjaGFuZ2luZyBwcmV2aWV3X21vZGUuXHJcblx0XHQgKlxyXG5cdFx0ICogQHBhcmFtIHtPYmplY3R9ICBbb3B0c11cclxuXHRcdCAqIEBwYXJhbSB7Ym9vbGVhbn0gW29wdHMuaGFyZD10cnVlXSAgICAgICAgICAgICAgUmUtcmVuZGVyIGFsbCBmaWVsZHM7IGZhbHNlID0+IG9ubHkgc2VsZWN0ZWQuXHJcblx0XHQgKiBAcGFyYW0ge2Jvb2xlYW59IFtvcHRzLnJlYnVpbGQ9dHJ1ZV0gICAgICAgICAgIElmIGhhcmQ6IHJlYnVpbGQgdmlhIGxvYWRfc2F2ZWRfc3RydWN0dXJlKCkuXHJcblx0XHQgKiBAcGFyYW0ge2Jvb2xlYW59IFtvcHRzLnJlaW5pdD10cnVlXSAgICAgICAgICAgIElmIGhhcmQrcmVidWlsZDogY2FsbCBfcmVpbml0X2FsbF9maWVsZHMoJ3ByZXZpZXcnKS5cclxuXHRcdCAqIEBwYXJhbSB7Ym9vbGVhbn0gW29wdHMucmVzdG9yZV9zZWxlY3Rpb249dHJ1ZV0gUmVzdG9yZSBwcmV2aW91c2x5IHNlbGVjdGVkIGZpZWxkLlxyXG5cdFx0ICogQHBhcmFtIHtib29sZWFufSBbb3B0cy5yZXN0b3JlX3Njcm9sbD10cnVlXSAgICBSZXN0b3JlIGNhbnZhcyBzY3JvbGwuXHJcblx0XHQgKiBAcGFyYW0ge2Jvb2xlYW59IFtvcHRzLnNpbGVudF9pbnNwZWN0b3I9ZmFsc2VdIFNraXAgSW5zcGVjdG9yIHN5bmMgdG8gYXZvaWQgbG9vcHMuXHJcblx0XHQgKiBAcGFyYW0ge3N0cmluZ30gIFtvcHRzLnNvdXJjZT0nc2V0dGluZ3MnXSAgICAgIENhbGxlciB0YWcgZm9yIGxvZ3MvZXZlbnRzLlxyXG5cdFx0ICovXHJcblx0XHRyZWZyZXNoX2NhbnZhcyhvcHRzID0ge30pIHtcclxuXHJcblx0XHRcdGlmICggdGhpcy5fX3JlZnJlc2hpbmdfY2FudmFzICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cdFx0XHR0aGlzLl9fcmVmcmVzaGluZ19jYW52YXMgPSB0cnVlO1xyXG5cclxuXHRcdFx0Y29uc3QgaGFyZCAgICAgICAgICAgICAgPSAob3B0cy5oYXJkICE9PSBmYWxzZSk7XHJcblx0XHRcdGNvbnN0IHJlYnVpbGQgICAgICAgICAgID0gKG9wdHMucmVidWlsZCAhPT0gZmFsc2UpO1xyXG5cdFx0XHRjb25zdCByZWluaXQgICAgICAgICAgICA9IChvcHRzLnJlaW5pdCAhPT0gZmFsc2UpO1xyXG5cdFx0XHRjb25zdCByZXN0b3JlX3NlbGVjdGlvbiA9IChvcHRzLnJlc3RvcmVfc2VsZWN0aW9uICE9PSBmYWxzZSk7XHJcblx0XHRcdGNvbnN0IHJlc3RvcmVfc2Nyb2xsICAgID0gKG9wdHMucmVzdG9yZV9zY3JvbGwgIT09IGZhbHNlKTtcclxuXHRcdFx0Y29uc3Qgc291cmNlICAgICAgICAgICAgPSBvcHRzLnNvdXJjZSB8fCAnYnVpbGRlcic7XHJcblx0XHRcdGNvbnN0IHNpbGVudF9pbnNwZWN0b3IgID0gKG9wdHMuc2lsZW50X2luc3BlY3RvciA9PT0gdHJ1ZSk7XHJcblxyXG5cdFx0XHRjb25zdCBldnMgICAgICAgPSAod2luZG93LldQQkNfQkZCX0NvcmUgJiYgd2luZG93LldQQkNfQkZCX0NvcmUuV1BCQ19CRkJfRXZlbnRzKSB8fCB7fTtcclxuXHRcdFx0Y29uc3QgRVZfQkVGT1JFID0gZXZzLkNBTlZBU19SRUZSRVNIIHx8ICd3cGJjOmJmYjpjYW52YXMtcmVmcmVzaCc7XHJcblx0XHRcdGNvbnN0IEVWX0FGVEVSICA9IGV2cy5DQU5WQVNfUkVGUkVTSEVEIHx8ICd3cGJjOmJmYjpjYW52YXMtcmVmcmVzaGVkJztcclxuXHJcblx0XHRcdHRyeSB7XHJcblx0XHRcdFx0Ly8gU25hcHNob3QgVUkgc3RhdGUuXHJcblx0XHRcdFx0Y29uc3QgaW5fcHJldmlldyA9ICEhdGhpcy5wcmV2aWV3X21vZGU7XHJcblx0XHRcdFx0Y29uc3QgY2FudmFzICAgICA9IHRoaXMuX2NhbnZhc19yb290IHx8IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoICcud3BiY19iZmJfX2NhbnZhcycgKSB8fCBkb2N1bWVudC5ib2R5O1xyXG5cdFx0XHRcdGNvbnN0IHNjX3RvcCAgICAgPSByZXN0b3JlX3Njcm9sbCA/IChjYW52YXMgPyBjYW52YXMuc2Nyb2xsVG9wIDogMCkgOiAwO1xyXG5cclxuXHRcdFx0XHRsZXQgc2VsX2VsID0gbnVsbCwgc2VsX2lkID0gbnVsbDtcclxuXHRcdFx0XHRpZiAoIHJlc3RvcmVfc2VsZWN0aW9uICYmIHR5cGVvZiB0aGlzLmdldF9zZWxlY3RlZF9maWVsZCA9PT0gJ2Z1bmN0aW9uJyApIHtcclxuXHRcdFx0XHRcdHNlbF9lbCA9IHRoaXMuZ2V0X3NlbGVjdGVkX2ZpZWxkKCk7XHJcblx0XHRcdFx0XHRpZiAoIHNlbF9lbCAmJiBzZWxfZWwuZ2V0QXR0cmlidXRlICkge1xyXG5cdFx0XHRcdFx0XHRzZWxfaWQgPSBzZWxfZWwuZ2V0QXR0cmlidXRlKCAnZGF0YS1pZCcgKTtcclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdC8vIFNpZ25hbCBcImJlZm9yZVwiIGZvciBwYWNrcyB0aGF0IHdhbnQgdG8gdGVhcmRvd24gb3ZlcmxheXMuXHJcblx0XHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRcdHRoaXMuYnVzICYmIHRoaXMuYnVzLmVtaXQgJiYgdGhpcy5idXMuZW1pdCggRVZfQkVGT1JFLCB7XHJcblx0XHRcdFx0XHRcdG1vZGUgICA6IGhhcmQgPyAnaGFyZCcgOiAnc29mdCcsXHJcblx0XHRcdFx0XHRcdHNvdXJjZSA6IHNvdXJjZSxcclxuXHRcdFx0XHRcdFx0cHJldmlldzogaW5fcHJldmlld1xyXG5cdFx0XHRcdFx0fSApO1xyXG5cdFx0XHRcdH0gY2F0Y2ggKCBfICkge31cclxuXHJcblx0XHRcdFx0Ly8gRG8gdGhlIHdvcmsuXHJcblx0XHRcdFx0aWYgKCAhaW5fcHJldmlldyApIHtcclxuXHRcdFx0XHRcdC8vIE5vdCBpbiBwcmV2aWV3OiBub3RoaW5nIHRvIHJlbmRlciwgYnV0IHN0aWxsIGVtaXQgQUZURVIgbGF0ZXIuXHJcblx0XHRcdFx0fSBlbHNlIGlmICggaGFyZCApIHtcclxuXHRcdFx0XHRcdGlmICggcmVidWlsZCApIHtcclxuXHRcdFx0XHRcdFx0dGhpcy5sb2FkX3NhdmVkX3N0cnVjdHVyZSggdGhpcy5nZXRfc3RydWN0dXJlKCksIHsgZGVmZXJJZlR5cGluZzogdHJ1ZSB9ICk7XHJcblx0XHRcdFx0XHRcdGlmICggcmVpbml0ICkge1xyXG5cdFx0XHRcdFx0XHRcdHRoaXMuX3JlaW5pdF9hbGxfZmllbGRzKCAncHJldmlldycgKTtcclxuXHRcdFx0XHRcdFx0fVxyXG5cdFx0XHRcdFx0fSBlbHNlIGlmICggdHlwZW9mIHRoaXMucmVuZGVyX3ByZXZpZXdfYWxsID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdFx0XHR0aGlzLnJlbmRlcl9wcmV2aWV3X2FsbCgpO1xyXG5cdFx0XHRcdFx0XHQvLyBTb21lIHBhY2tzIGluaXRpYWxpemUgaW4gb25fZmllbGRfZHJvcCgpOyBoeWRyYXRlIHRoZW0gZm9yIHNvZnQgaGFyZC1yZWZyZXNoLlxyXG5cdFx0XHRcdFx0XHR0aGlzLl9yZWluaXRfYWxsX2ZpZWxkcyggJ3ByZXZpZXcnICk7XHJcblx0XHRcdFx0XHR9IGVsc2Uge1xyXG5cdFx0XHRcdFx0XHRjb25zdCBub2RlcyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoICcud3BiY19iZmJfX2ZpZWxkJyApO1xyXG5cdFx0XHRcdFx0XHRmb3IgKCBsZXQgaSA9IDA7IGkgPCBub2Rlcy5sZW5ndGg7IGkrKyApIHtcclxuXHRcdFx0XHRcdFx0XHR0aGlzLnJlbmRlcl9wcmV2aWV3KCBub2Rlc1tpXSwgeyBmb3JjZTogdHJ1ZSB9ICk7XHJcblx0XHRcdFx0XHRcdH1cclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHR9IGVsc2Uge1xyXG5cdFx0XHRcdFx0Ly8gc29mdCA/Pz8/XHJcblx0XHRcdFx0XHRpZiAoIHNlbF9lbCApIHtcclxuXHRcdFx0XHRcdFx0dGhpcy5yZW5kZXJfcHJldmlldyggc2VsX2VsLCB7IGZvcmNlOiB0cnVlIH0gKTtcclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdC8vIFJlc3RvcmUgc2VsZWN0aW9uICsgc2Nyb2xsLlxyXG5cdFx0XHRcdGlmICggcmVzdG9yZV9zZWxlY3Rpb24gJiYgc2VsX2lkICYmIHR5cGVvZiB0aGlzLnNlbGVjdF9ieV9kYXRhX2lkID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdFx0dGhpcy5zZWxlY3RfYnlfZGF0YV9pZCggc2VsX2lkLCB7IHNpbGVudDogdHJ1ZSB9ICk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdGlmICggcmVzdG9yZV9zY3JvbGwgJiYgY2FudmFzICkge1xyXG5cdFx0XHRcdFx0Y2FudmFzLnNjcm9sbFRvcCA9IHNjX3RvcDtcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdC8vIE9wdGlvbmFsIGJyaWRnZTogYXNrIEluc3BlY3RvciB0byBzeW5jIHRvIHRoZSBzZWxlY3RlZCBlbGVtZW50ICh1bmxlc3Mgc2lsZW5jZWQpLlxyXG5cdFx0XHRcdGlmICggIXNpbGVudF9pbnNwZWN0b3IgKSB7XHJcblx0XHRcdFx0XHR0cnkge1xyXG5cdFx0XHRcdFx0XHR0aGlzLl9pbnNwZWN0b3JfYnJpZGdlICYmIHRoaXMuX2luc3BlY3Rvcl9icmlkZ2Uuc3luY19mcm9tX3NlbGVjdGVkICYmIHRoaXMuX2luc3BlY3Rvcl9icmlkZ2Uuc3luY19mcm9tX3NlbGVjdGVkKCk7XHJcblx0XHRcdFx0XHR9IGNhdGNoICggXyApIHt9XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHQvLyBTaWduYWwgXCJhZnRlclwiIHNvIHBhY2tzIGNhbiByZS1pbml0IHdpZGdldHMgKHRpbWUgc2VsZWN0b3IsIG1hc2tzLCBldGMuKS5cclxuXHRcdFx0XHR0cnkge1xyXG5cdFx0XHRcdFx0dGhpcy5idXMgJiYgdGhpcy5idXMuZW1pdCAmJiB0aGlzLmJ1cy5lbWl0KCBFVl9BRlRFUiwge1xyXG5cdFx0XHRcdFx0XHRtb2RlICAgOiBoYXJkID8gJ2hhcmQnIDogJ3NvZnQnLFxyXG5cdFx0XHRcdFx0XHRzb3VyY2UgOiBzb3VyY2UsXHJcblx0XHRcdFx0XHRcdHByZXZpZXc6IGluX3ByZXZpZXdcclxuXHRcdFx0XHRcdH0gKTtcclxuXHRcdFx0XHR9IGNhdGNoICggXyApIHtcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHR9IGZpbmFsbHkge1xyXG5cdFx0XHRcdHRoaXMuX19yZWZyZXNoaW5nX2NhbnZhcyA9IGZhbHNlO1xyXG5cdFx0XHR9XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBPcHRpb25hbCBjb252ZW5pZW5jZTogcmVuZGVyIGFsbCBwcmV2aWV3cyAobm8gcmVidWlsZCkuXHJcblx0XHQgKiBVc2VmdWwgaWYgeW91IHdhbnQgYSBmYXN0IFwiaGFyZFwiIHJlZnJlc2ggd2l0aG91dCBzdHJ1Y3R1cmUgcmVsb2FkLlxyXG5cdFx0ICovXHJcblx0XHRyZW5kZXJfcHJldmlld19hbGwoKSB7XHJcblx0XHRcdGNvbnN0IHJvb3QgID0gdGhpcy5wYWdlc19jb250YWluZXIgfHwgZG9jdW1lbnQ7XHJcblx0XHRcdGNvbnN0IG5vZGVzID0gcm9vdC5xdWVyeVNlbGVjdG9yQWxsKCAnLndwYmNfYmZiX19wYW5lbC0tcHJldmlldyAud3BiY19iZmJfX2ZpZWxkJyApO1xyXG5cdFx0XHRmb3IgKCBsZXQgaSA9IDA7IGkgPCBub2Rlcy5sZW5ndGg7IGkrKyApIHtcclxuXHRcdFx0XHR0aGlzLnJlbmRlcl9wcmV2aWV3KCBub2Rlc1tpXSwgeyBmb3JjZTogdHJ1ZSB9ICk7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBEdXBsaWNhdGUgYSBmaWVsZCBvciBzZWN0aW9uIGFuZCBpbnNlcnQgdGhlIGNvcHkgcmlnaHQgYWZ0ZXIgdGhlIG9yaWdpbmFsLlxyXG5cdFx0ICogLSBGaWVsZHM6IHJlc3BlY3RzIHVzYWdlIGxpbWl0czsgZ2VuZXJhdGVzIG5ldyB1bmlxdWUgaWQvbmFtZS9odG1sX2lkICsgdWlkOyByZS1yZW5kZXJzIHByZXZpZXcvb3ZlcmxheS5cclxuXHRcdCAqIC0gU2VjdGlvbnM6IGRlZXAtY2xvbmVzOyBtYWtlcyBhbGwgY29udGFpbmVkIGZpZWxkcyB1bmlxdWU7IHJlLWluaXRzIHJlc2l6ZXJzL3NvcnRhYmxlczsgcmUtcmVuZGVycy5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBlbCAtIFRoZSAud3BiY19iZmJfX2ZpZWxkIG9yIC53cGJjX2JmYl9fc2VjdGlvbiB0byBkdXBsaWNhdGUuXHJcblx0XHQgKiBAcmV0dXJucyB7SFRNTEVsZW1lbnR8bnVsbH0gVGhlIG5ld2x5IGluc2VydGVkIGNvcHksIG9yIG51bGwgaWYgYmxvY2tlZCAoZS5nLiwgdXNhZ2UgbGltaXRzKS5cclxuXHRcdCAqL1xyXG5cdFx0ZHVwbGljYXRlX2l0ZW0oZWwpIHtcclxuXHRcdFx0aWYgKCAhZWwgfHwgIShlbC5jbGFzc0xpc3Q/LmNvbnRhaW5zKCAnd3BiY19iZmJfX2ZpZWxkJyApIHx8IGVsLmNsYXNzTGlzdD8uY29udGFpbnMoICd3cGJjX2JmYl9fc2VjdGlvbicgKSkgKSB7XHJcblx0XHRcdFx0cmV0dXJuIG51bGw7XHJcblx0XHRcdH1cclxuXHRcdFx0aWYgKCBlbC5jbGFzc0xpc3QuY29udGFpbnMoICd3cGJjX2JmYl9fZmllbGQnICkgKSB7XHJcblx0XHRcdFx0cmV0dXJuIHRoaXMuX2R1cGxpY2F0ZV9maWVsZCggZWwgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRpZiAoIGVsLmNsYXNzTGlzdC5jb250YWlucyggJ3dwYmNfYmZiX19zZWN0aW9uJyApICkge1xyXG5cdFx0XHRcdHJldHVybiB0aGlzLl9kdXBsaWNhdGVfc2VjdGlvbiggZWwgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIER1cGxpY2F0ZSBhIHNpbmdsZSBmaWVsZCBub2RlLlxyXG5cdFx0ICogR2F0ZSBieSB1c2FnZSBsaW1pdCwgcmVidWlsZCB2aWEgYnVpbGRfZmllbGQoKSBzbyBhbGwgaW52YXJpYW50cyBzdGF5IGNvbnNpc3RlbnQuXHJcblx0XHQgKlxyXG5cdFx0ICogQHByaXZhdGVcclxuXHRcdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGZpZWxkX2VsXHJcblx0XHQgKiBAcmV0dXJucyB7SFRNTEVsZW1lbnR8bnVsbH1cclxuXHRcdCAqL1xyXG5cdFx0X2R1cGxpY2F0ZV9maWVsZChmaWVsZF9lbCkge1xyXG5cdFx0XHRjb25zdCBkYXRhICAgICA9IFdQQkNfRm9ybV9CdWlsZGVyX0hlbHBlci5nZXRfYWxsX2RhdGFfYXR0cmlidXRlcyggZmllbGRfZWwgKTtcclxuXHRcdFx0Y29uc3QgdXNhZ2VLZXkgPSBmaWVsZF9lbC5kYXRhc2V0LnVzYWdlX2tleSB8fCBkYXRhLnVzYWdlX2tleSB8fCBkYXRhLnR5cGUgfHwgJ2ZpZWxkJztcclxuXHJcblx0XHRcdC8vIFJlc3BlY3QgdXNhZ2UgbGltaXRzLlxyXG5cdFx0XHRpZiAoICF0aGlzLnVzYWdlLmdhdGVfb3JfYWxlcnQoIHVzYWdlS2V5LCB7IGxhYmVsOiBkYXRhLmxhYmVsIHx8IHVzYWdlS2V5IH0gKSApIHtcclxuXHRcdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gQnVpbGQgYSBmcmVzaCBmaWVsZDsgbGV0IHRoZSBidWlsZGVyIGFzc2lnbiB1bmlxdWUgaWQvbmFtZS9odG1sX2lkIGFuZCB1aWQuXHJcblx0XHRcdGNvbnN0IHRvQnVpbGQgPSB7IC4uLmRhdGEgfTtcclxuXHRcdFx0Ly8gQ2xlYXIgaWRlbnRpZmllcnMgdG8gZm9yY2UgdW5pcXVlbmVzcyBvbiB0aGUgZHVwbGljYXRlLlxyXG5cdFx0XHRkZWxldGUgdG9CdWlsZC5pZDtcclxuXHRcdFx0ZGVsZXRlIHRvQnVpbGQubmFtZTtcclxuXHRcdFx0aWYgKCAnaHRtbF9pZCcgaW4gdG9CdWlsZCApIGRlbGV0ZSB0b0J1aWxkLmh0bWxfaWQ7XHJcblx0XHRcdC8vIFZFUlkgSU1QT1JUQU5UITogZHJvcCB0aGUgb3JpZ2luYWwgVUlEIHNvIGJ1aWxkX2ZpZWxkIGNyZWF0ZXMgYSBuZXcgb25lLlxyXG5cdFx0XHRpZiAoICd1aWQnIGluIHRvQnVpbGQgKSB7XHJcblx0XHRcdFx0ZGVsZXRlIHRvQnVpbGQudWlkO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRjb25zdCBjb3B5ID0gdGhpcy5idWlsZF9maWVsZCggdG9CdWlsZCApO1xyXG5cdFx0XHRpZiAoICFjb3B5ICkgcmV0dXJuIG51bGw7XHJcblxyXG5cdFx0XHRpZiAoIGNvcHkuaGFzQXR0cmlidXRlKCAnZGF0YS1kcmFnZ2FibGUnICkgKSB7XHJcblx0XHRcdFx0Y29weS5yZW1vdmVBdHRyaWJ1dGUoICdkYXRhLWRyYWdnYWJsZScgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRjb3B5LmNsYXNzTGlzdC5hZGQoICd3cGJjX2JmYl9fZHJhZy1hbnl3aGVyZScgKTtcclxuXHJcblx0XHRcdC8vIEluc2VydCByaWdodCBhZnRlciBvcmlnaW5hbC5cclxuXHRcdFx0ZmllbGRfZWwucGFyZW50Tm9kZS5pbnNlcnRCZWZvcmUoIGNvcHksIGZpZWxkX2VsLm5leHRTaWJsaW5nICk7XHJcblxyXG5cdFx0XHQvLyBBbm5vdW5jZSAmIGhvb2tzLlxyXG5cdFx0XHR0aGlzLl9lbWl0X2NvbnN0KCBXUEJDX0JGQl9FdmVudHMuRklFTERfQURELCB7XHJcblx0XHRcdFx0ZWwgIDogY29weSxcclxuXHRcdFx0XHRkYXRhOiBXUEJDX0Zvcm1fQnVpbGRlcl9IZWxwZXIuZ2V0X2FsbF9kYXRhX2F0dHJpYnV0ZXMoIGNvcHkgKVxyXG5cdFx0XHR9ICk7XHJcblx0XHRcdHRoaXMudXNhZ2UudXBkYXRlX3BhbGV0dGVfdWkoKTtcclxuXHRcdFx0dGhpcy50cmlnZ2VyX2ZpZWxkX2Ryb3BfY2FsbGJhY2soIGNvcHksICdkcm9wJyApO1xyXG5cdFx0XHR0aGlzLnNlbGVjdF9maWVsZCggY29weSwgeyBzY3JvbGxJbnRvVmlldzogdHJ1ZSB9ICk7XHJcblxyXG5cdFx0XHRyZXR1cm4gY29weTtcclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIER1cGxpY2F0ZSBhIHNlY3Rpb24gKHdpdGggYWxsIG5lc3RlZCBmaWVsZHMvc2VjdGlvbnMpLlxyXG5cdFx0ICogRW5zdXJlcyBldmVyeSBjb250YWluZWQgZmllbGQgaGFzIHVuaXF1ZSBpZC9uYW1lL2h0bWxfaWQgYW5kIGEgbmV3IHVpZDsgcmUtaW5pdHMgcmVzaXplcnMgJiBzb3J0YWJsZXMuXHJcblx0XHQgKlxyXG5cdFx0ICogQHByaXZhdGVcclxuXHRcdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IHNlY3Rpb25fZWwgLSAud3BiY19iZmJfX3NlY3Rpb25cclxuXHRcdCAqIEByZXR1cm5zIHtIVE1MRWxlbWVudHxudWxsfVxyXG5cdFx0ICovXHJcblx0XHRfZHVwbGljYXRlX3NlY3Rpb24oc2VjdGlvbl9lbCkge1xyXG5cdFx0XHRpZiAoICFzZWN0aW9uX2VsIHx8ICFzZWN0aW9uX2VsLmNsYXNzTGlzdD8uY29udGFpbnMoICd3cGJjX2JmYl9fc2VjdGlvbicgKSApIHJldHVybiBudWxsO1xyXG5cclxuXHRcdFx0Ly8gMSkgRGVlcCBjbG9uZSArIHNjcnViIFVJIGFydGlmYWN0c1xyXG5cdFx0XHRjb25zdCBjbG9uZSA9IHNlY3Rpb25fZWwuY2xvbmVOb2RlKCB0cnVlICk7XHJcblx0XHRcdGNsb25lLnF1ZXJ5U2VsZWN0b3JBbGwoICcud3BiY19iZmJfX292ZXJsYXktY29udHJvbHMsLnNvcnRhYmxlLWdob3N0LC5zb3J0YWJsZS1jaG9zZW4sLnNvcnRhYmxlLWZhbGxiYWNrJyApXHJcblx0XHRcdFx0LmZvckVhY2goIG4gPT4gbi5yZW1vdmUoKSApO1xyXG5cclxuXHRcdFx0Ly8gQ2xlYXIgZmxhZ3MgY29waWVkIHdoaWxlIHR5cGluZy9kcmFnZ2luZyB0aGF0IGNhbiBkaXNhYmxlIERuRC5cclxuXHRcdFx0Y29uc3QgY2xlYXJEcmFnRmxhZ3MgPSAobikgPT4ge1xyXG5cdFx0XHRcdG4ucmVtb3ZlQXR0cmlidXRlKCAnZGF0YS1kcmFnZ2FibGUnICk7XHJcblx0XHRcdFx0bi5yZW1vdmVBdHRyaWJ1dGUoICdkcmFnZ2FibGUnICk7XHJcblx0XHRcdH07XHJcblx0XHRcdGNsZWFyRHJhZ0ZsYWdzKCBjbG9uZSApO1xyXG5cdFx0XHRjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKCAnLndwYmNfYmZiX19zZWN0aW9uLCAud3BiY19iZmJfX2ZpZWxkJyApLmZvckVhY2goIG4gPT4ge1xyXG5cdFx0XHRcdGNsZWFyRHJhZ0ZsYWdzKCBuICk7XHJcblx0XHRcdFx0aWYgKCBuLmNsYXNzTGlzdC5jb250YWlucyggJ3dwYmNfYmZiX19maWVsZCcgKSApIHtcclxuXHRcdFx0XHRcdG4uY2xhc3NMaXN0LmFkZCggJ3dwYmNfYmZiX19kcmFnLWFueXdoZXJlJyApO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fSApO1xyXG5cclxuXHRcdFx0Ly8gMS41KSBVU0FHRS1MSU1JVCBQUkVGTElHSFQgKEJMT0NLIGlmIGxpbWl0cyB3b3VsZCBiZSBleGNlZWRlZClcclxuXHRcdFx0Y29uc3QgcHJlID0gdGhpcy5fcHJlZmxpZ2h0X3VzYWdlX2Zvcl9jbG9uZSggY2xvbmUsIC8qIHN0cmF0ZWd5ICovICdibG9jaycgKTsgLy8gU3RyYXRlZyAnYmxvY2snIC0gc2hvdyB3YXJuaW5nIGFuZCBkbyAgbm90IGFsbG93IHRvIG1ha2UgZHVwbGljYXRpb24hXHJcblx0XHRcdC8vIGNvbnN0IHByZSA9IHRoaXMuX3ByZWZsaWdodF91c2FnZV9mb3JfY2xvbmUoIGNsb25lLCAvKiBzdHJhdGVneSAqLyAnc3RyaXAnICk7IC8vIFN0cmF0ZWcgJ3N0cmlwJyAtIGF1dG8tdHJpbSBlbGVtZW50cywgZnJvbSBzZWN0aW9uLCAgaWZ0aGV5ICBvdXQgb2YgbGltaXRzLlxyXG5cdFx0XHRpZiAoICEgcHJlLm9rICkge1xyXG5cdFx0XHRcdGNvbnN0IG1zZyA9IHByZS5vZmZlbmRlcnMubWFwKCBvID0+IGAtIOKAnCR7by5rZXl94oCdIOKAlCBsaW1pdCAke28ubGltaXR9OyBoYXZlICR7by51c2VkfSwgd291bGQgYWRkICR7by5hZGR9YCApLmpvaW4oICdcXG4nICk7XHJcblx0XHRcdFx0YWxlcnQoIGBDYW5ub3QgZHVwbGljYXRlIHNlY3Rpb247IHVzYWdlIGxpbWl0cyB3b3VsZCBiZSBleGNlZWRlZDpcXG4ke21zZ31gICk7XHJcblx0XHRcdFx0dGhpcy5fYW5ub3VuY2U/LiggJ1NlY3Rpb24gZHVwbGljYXRpb24gYmxvY2tlZCBieSBsaW1pdHMuJyApO1xyXG5cdFx0XHRcdHJldHVybiBudWxsO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyAyKSBJbnNlcnQgYWZ0ZXIgc291cmNlXHJcblx0XHRcdHNlY3Rpb25fZWwuaW5zZXJ0QWRqYWNlbnRFbGVtZW50KCAnYWZ0ZXJlbmQnLCBjbG9uZSApO1xyXG5cclxuXHRcdFx0Ly8gMykgTWFrZSBpZHMvbmFtZXMvdWlkcyB1bmlxdWUgdmlhIGV4aXN0aW5nIGhlbHBlcnNcclxuXHRcdFx0dGhpcy5wYWdlc19zZWN0aW9ucy5fcmV0YWdfdWlkc19pbl9zdWJ0cmVlPy4oIGNsb25lICk7XHJcblx0XHRcdHRoaXMucGFnZXNfc2VjdGlvbnMuX2RlZHVwZV9zdWJ0cmVlX3N0cmljdD8uKCBjbG9uZSApO1xyXG5cclxuXHRcdFx0Ly8gNCkgT3ZlcmxheXMgKG91dGVyICsgQUxMIG5lc3RlZCBzZWN0aW9ucy9maWVsZHMpXHJcblx0XHRcdHRoaXMuYWRkX292ZXJsYXlfdG9vbGJhcj8uKCBjbG9uZSApO1xyXG5cdFx0XHRjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKCAnLndwYmNfYmZiX19zZWN0aW9uLCAud3BiY19iZmJfX2ZpZWxkJyApLmZvckVhY2goIGVsID0+IHRoaXMuYWRkX292ZXJsYXlfdG9vbGJhcj8uKCBlbCApICk7XHJcblxyXG5cdFx0XHQvLyA1KSBTb3J0YWJsZSB3aXJpbmcgdXNpbmcgaGVscGVyc1xyXG5cdFx0XHQvLyAgICAtIFNlY3Rpb25zIHNvcnRhYmxlIGFtb25nIHNpYmxpbmdzIChvdXRlciArIG5lc3RlZClcclxuXHRcdFx0dGhpcy5wYWdlc19zZWN0aW9ucy5pbml0X3NlY3Rpb25fc29ydGFibGU/LiggY2xvbmUgKTtcclxuXHRcdFx0Y2xvbmUucXVlcnlTZWxlY3RvckFsbCggJy53cGJjX2JmYl9fc2VjdGlvbicgKS5mb3JFYWNoKCBzID0+IHRoaXMucGFnZXNfc2VjdGlvbnMuaW5pdF9zZWN0aW9uX3NvcnRhYmxlPy4oIHMgKSApO1xyXG5cclxuXHRcdFx0Ly8gICAgLSBGaWVsZCBkcm9wIHpvbmVzIGluc2lkZSBjb2x1bW5zL2NvbnRhaW5lcnMuXHJcblx0XHRcdHRoaXMucGFnZXNfc2VjdGlvbnMuaW5pdF9hbGxfbmVzdGVkX3NvcnRhYmxlcz8uKCBjbG9uZSApO1xyXG5cclxuXHRcdFx0Ly8gICAgLSBEZWZlbnNpdmUgcGFzczogZW5zdXJlIGV2ZXJ5IGNvbHVtbiBhY3R1YWxseSBoYXMgYSBTb3J0YWJsZSBpbnN0YW5jZVxyXG5cdFx0XHRjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKCAnLndwYmNfYmZiX19jb2x1bW4nICkuZm9yRWFjaCggY29sID0+IHtcclxuXHRcdFx0XHRpZiAoIHR5cGVvZiBTb3J0YWJsZSAhPT0gJ3VuZGVmaW5lZCcgJiYgIVNvcnRhYmxlLmdldD8uKCBjb2wgKSApIHtcclxuXHRcdFx0XHRcdHRoaXMuaW5pdF9zb3J0YWJsZT8uKCBjb2wgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdH0gKTtcclxuXHJcblx0XHRcdC8vIDYpIFJlc2l6ZXJzIChvdXRlciArIG5lc3RlZCkgYW5kIG5vcm1hbGl6ZSBiYXNlcy5cclxuXHRcdFx0dGhpcy5faW5pdF9yZXNpemVyc19mb3Jfc2VjdGlvbj8uKCBjbG9uZSApO1xyXG5cdFx0XHRjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKCAnLndwYmNfYmZiX19zZWN0aW9uJyApLmZvckVhY2goIHMgPT4gdGhpcy5faW5pdF9yZXNpemVyc19mb3Jfc2VjdGlvbj8uKCBzICkgKTtcclxuXHRcdFx0Y2xvbmUucXVlcnlTZWxlY3RvckFsbCggJy53cGJjX2JmYl9fcm93JyApLmZvckVhY2goIHJvdyA9PiB7XHJcblx0XHRcdFx0Y29uc3QgZWZmID0gdGhpcy5sYXlvdXQuY29tcHV0ZV9lZmZlY3RpdmVfYmFzZXNfZnJvbV9yb3coIHJvdywgdGhpcy5jb2xfZ2FwX3BlcmNlbnQgKTtcclxuXHRcdFx0XHR0aGlzLmxheW91dC5hcHBseV9iYXNlc190b19yb3coIHJvdywgZWZmLmJhc2VzICk7XHJcblx0XHRcdH0gKTtcclxuXHJcblx0XHRcdC8vIDcpIFJlaHlkcmF0ZSBmaWVsZCByZW5kZXJlcnMgKHNvIHdpZGdldHMgYmluZCkuXHJcblx0XHRcdGNsb25lLnF1ZXJ5U2VsZWN0b3JBbGwoICcud3BiY19iZmJfX2ZpZWxkJyApLmZvckVhY2goIGYgPT4gdGhpcy50cmlnZ2VyX2ZpZWxkX2Ryb3BfY2FsbGJhY2s/LiggZiwgJ2xvYWQnICkgKTtcclxuXHJcblx0XHRcdC8vIDgpIEhvdXNla2VlcGluZy9VSS5cclxuXHRcdFx0dGhpcy51c2FnZT8udXBkYXRlX3BhbGV0dGVfdWk/LigpO1xyXG5cdFx0XHR0aGlzLnNlbGVjdF9maWVsZD8uKCBjbG9uZSwgeyBzY3JvbGxJbnRvVmlldzogdHJ1ZSB9ICk7XHJcblx0XHRcdHRoaXMuYnVzPy5lbWl0Py4oIFdQQkNfQkZCX0V2ZW50cy5GSUVMRF9BREQsIHtcclxuXHRcdFx0XHRlbCA6IGNsb25lLFxyXG5cdFx0XHRcdGlkIDogY2xvbmUuZGF0YXNldC5pZCxcclxuXHRcdFx0XHR1aWQ6IGNsb25lLmRhdGFzZXQudWlkXHJcblx0XHRcdH0gKTtcclxuXHJcblx0XHRcdHJldHVybiBjbG9uZTtcclxuXHRcdH1cclxuXHJcblx0XHQvKipcclxuXHRcdCAqIENyZWF0ZSAmIHJldHVybiBhIHVuaXF1ZS1pc2ggdWlkIHNpbWlsYXIgdG8gYnVpbGRfZmllbGQoKSBzZW1hbnRpY3MuXHJcblx0XHQgKlxyXG5cdFx0ICogQHByaXZhdGVcclxuXHRcdCAqIEBwYXJhbSB7c3RyaW5nfSBwcmVmaXhcclxuXHRcdCAqIEByZXR1cm5zIHtzdHJpbmd9XHJcblx0XHQgKi9cclxuXHRcdF9nZW5lcmF0ZV91aWQocHJlZml4ID0gJ2YnKSB7XHJcblx0XHRcdHJldHVybiBgJHtwcmVmaXh9LSR7Kyt0aGlzLl91aWRfY291bnRlcn0tJHtEYXRlLm5vdygpfS0ke01hdGgucmFuZG9tKCkudG9TdHJpbmcoIDM2ICkuc2xpY2UoIDIsIDcgKX1gO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8qKlxyXG5cdFx0ICogUmVtb3ZlIGFsbCByZXNpemVycyBpbiBhIHNlY3Rpb24gcm93IGFuZCByZWNyZWF0ZSB0aGVtIHdpdGggd29ya2luZyBoYW5kbGVycy5cclxuXHRcdCAqIChOZWVkZWQgYmVjYXVzZSBldmVudCBsaXN0ZW5lcnMgZG8gbm90IGNvcHkgb24gY2xvbmVOb2RlKHRydWUpLilcclxuXHRcdCAqXHJcblx0XHQgKiBAcHJpdmF0ZVxyXG5cdFx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gc2VjdGlvbl9lbCAtIFRoZSBjbG9uZWQgLndwYmNfYmZiX19zZWN0aW9uXHJcblx0XHQgKiBAcmV0dXJucyB7dm9pZH1cclxuXHRcdCAqL1xyXG5cdFx0X2luaXRfcmVzaXplcnNfZm9yX3NlY3Rpb24oc2VjdGlvbl9lbCkge1xyXG5cdFx0XHRjb25zdCByb3cgPSBzZWN0aW9uX2VsPy5xdWVyeVNlbGVjdG9yKCAnOnNjb3BlID4gLndwYmNfYmZiX19yb3cnICk7XHJcblx0XHRcdGlmICggIXJvdyApIHJldHVybjtcclxuXHRcdFx0dGhpcy5fcmVidWlsZF9yZXNpemVyc19mb3Jfcm93KCByb3cgKTtcclxuXHRcdH1cclxuXHJcblx0fVxyXG5cclxuXHJcblx0Ly8gQm9vdHN0cmFwIGZhY2lsaXR5ICsgYXV0by1pbml0IG9uIERPTSByZWFkeS5cclxuXHR3LldQQkNfQkZCID0gdy5XUEJDX0JGQiB8fCB7fTtcclxuXHJcblx0dy5XUEJDX0JGQi5ib290c3RyYXAgPSBmdW5jdGlvbiBib290c3RyYXAob3B0aW9ucyA9IHt9KSB7XHJcblx0XHRsZXQgYiA9IG51bGw7XHJcblx0XHR0cnkge1xyXG5cdFx0XHRiID0gbmV3IFdQQkNfRm9ybV9CdWlsZGVyKCBvcHRpb25zICk7XHJcblx0XHR9IGNhdGNoICggZSApIHtcclxuXHRcdFx0Y29uc29sZS5lcnJvciggJ1dQQkNfQkZCIGJvb3RzdHJhcCBmYWlsZWQ6JywgZSApO1xyXG5cdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdH1cclxuXHRcdHdpbmRvdy53cGJjX2JmYiA9IGI7XHJcblx0XHQvLyBSZXNvbHZlIEFQSSAncmVhZHknIGlmIGl0IGV4aXN0cyBhbHJlYWR5OyBvdGhlcndpc2UgdGhlIEFQSSB3aWxsIHJlc29sdmUgaXRzZWxmIHdoZW4gY3JlYXRlZC5cclxuXHRcdGlmICggd2luZG93LndwYmNfYmZiX2FwaSAmJiB0eXBlb2Ygd2luZG93LndwYmNfYmZiX2FwaS5fcmVzb2x2ZVJlYWR5ID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHR3aW5kb3cud3BiY19iZmJfYXBpLl9yZXNvbHZlUmVhZHkoIGIgKTtcclxuXHRcdH1cclxuXHRcdHJldHVybiBiO1xyXG5cdH07XHJcblxyXG5cdC8qKlxyXG5cdCAqID09IFB1YmxpYywgc3RhYmxlIEFQSSBvZiBCb29raW5nIEZvcm0gQnVpbGRlciAoQkZCKS5cclxuXHQgKlxyXG5cdCAqIENvbnN1bWVycyBzaG91bGQgcHJlZmVyOiB3cGJjX2JmYl9hcGkub24oV1BCQ19CRkJfRXZlbnRzLkZJRUxEX0FERCwgaGFuZGxlcilcclxuXHQgKi9cclxuXHR3LndwYmNfYmZiX2FwaSA9IChmdW5jdGlvbiAoKSB7XHJcblx0XHQvLyAncmVhZHknIHByb21pc2UuIFJlc29sdmVzIG9uY2UgdGhlIGJ1aWxkZXIgaW5zdGFuY2UgZXhpc3RzLlxyXG5cdFx0bGV0IF9yZXNvbHZlUmVhZHk7XHJcblx0XHRjb25zdCByZWFkeSA9IG5ldyBQcm9taXNlKCByID0+IHtcclxuXHRcdFx0X3Jlc29sdmVSZWFkeSA9IHI7XHJcblx0XHR9ICk7XHJcblx0XHQvLyBFamVjdC9yZXNvbHZlIGFmdGVyIGEgdGltZW91dCBzbyBjYWxsZXJzIGFyZW7igJl0IHN0dWNrIGZvcmV2ZXI6LlxyXG5cdFx0c2V0VGltZW91dCggKCkgPT4ge1xyXG5cdFx0XHRfcmVzb2x2ZVJlYWR5KCB3aW5kb3cud3BiY19iZmIgfHwgbnVsbCApO1xyXG5cdFx0fSwgMzAwMCApO1xyXG5cclxuXHRcdC8vIElmIGJ1aWxkZXIgYWxyZWFkeSBleGlzdHMgKGUuZy4sIGJvb3RzdHJhcCByYW4gZWFybGllciksIHJlc29sdmUgaW1tZWRpYXRlbHkuXHJcblx0XHRpZiAoIHdpbmRvdy53cGJjX2JmYiApIHtcclxuXHRcdFx0X3Jlc29sdmVSZWFkeSggd2luZG93LndwYmNfYmZiICk7XHJcblx0XHR9XHJcblxyXG5cdFx0cmV0dXJuIHtcclxuXHRcdFx0cmVhZHksXHJcblx0XHRcdC8vIGludGVybmFsIGhvb2sgdXNlZCBieSBib290c3RyYXAgdG8gcmVzb2x2ZSBpZiBBUEkgd2FzIGNyZWF0ZWQgZmlyc3QuXHJcblx0XHRcdF9yZXNvbHZlUmVhZHksXHJcblxyXG5cdFx0XHQvKiogQHJldHVybnMge0hUTUxFbGVtZW50fG51bGx9ICovXHJcblx0XHRcdGdldF9zZWxlY3Rpb25fZWwoKSB7XHJcblx0XHRcdFx0Y29uc3QgYiA9IHdpbmRvdy53cGJjX2JmYjtcclxuXHRcdFx0XHRyZXR1cm4gYj8uZ2V0X3NlbGVjdGVkX2ZpZWxkPy4oKSA/PyBudWxsO1xyXG5cdFx0XHR9LFxyXG5cdFx0XHQvKiogQHJldHVybnMge3N0cmluZ3xudWxsfSAqL1xyXG5cdFx0XHRnZXRfc2VsZWN0aW9uX3VpZCgpIHtcclxuXHRcdFx0XHRjb25zdCBiICA9IHdpbmRvdy53cGJjX2JmYjtcclxuXHRcdFx0XHRjb25zdCBlbCA9IGI/LmdldF9zZWxlY3RlZF9maWVsZD8uKCk7XHJcblx0XHRcdFx0cmV0dXJuIGVsPy5kYXRhc2V0Py51aWQgPz8gbnVsbDtcclxuXHRcdFx0fSxcclxuXHRcdFx0Y2xlYXIoKSB7XHJcblx0XHRcdFx0d2luZG93LndwYmNfYmZiPy5zZWxlY3RfZmllbGQ/LiggbnVsbCApO1xyXG5cdFx0XHR9LFxyXG5cdFx0XHQvKipcclxuXHRcdFx0ICogQHBhcmFtIHtzdHJpbmd9IHVpZFxyXG5cdFx0XHQgKiBAcGFyYW0ge09iamVjdH0gW29wdHM9e31dXHJcblx0XHRcdCAqIEByZXR1cm5zIHtib29sZWFufVxyXG5cdFx0XHQgKi9cclxuXHRcdFx0c2VsZWN0X2J5X3VpZCh1aWQsIG9wdHMgPSB7fSkge1xyXG5cdFx0XHRcdGNvbnN0IGIgID0gd2luZG93LndwYmNfYmZiO1xyXG5cclxuXHRcdFx0XHRjb25zdCBlc2MgPSBXUEJDX0JGQl9TYW5pdGl6ZS5lc2NfYXR0cl92YWx1ZV9mb3Jfc2VsZWN0b3IoIHVpZCApO1xyXG5cdFx0XHRcdGNvbnN0IGVsICA9IGI/LnBhZ2VzX2NvbnRhaW5lcj8ucXVlcnlTZWxlY3Rvcj8uKFxyXG5cdFx0XHRcdFx0YC53cGJjX2JmYl9fZmllbGRbZGF0YS11aWQ9XCIke2VzY31cIl0sIC53cGJjX2JmYl9fc2VjdGlvbltkYXRhLXVpZD1cIiR7ZXNjfVwiXWBcclxuXHRcdFx0XHQpO1xyXG5cclxuXHRcdFx0XHRpZiAoIGVsICkge1xyXG5cdFx0XHRcdFx0Yi5zZWxlY3RfZmllbGQoIGVsLCBvcHRzICk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdHJldHVybiAhIWVsO1xyXG5cdFx0XHR9LFxyXG5cdFx0XHQvKiogQHJldHVybnMge0FycmF5fSAqL1xyXG5cdFx0XHRnZXRfc3RydWN0dXJlKCkge1xyXG5cdFx0XHRcdHJldHVybiB3aW5kb3cud3BiY19iZmI/LmdldF9zdHJ1Y3R1cmU/LigpID8/IFtdO1xyXG5cdFx0XHR9LFxyXG5cdFx0XHQvKiogQHBhcmFtIHtBcnJheX0gcyAqL1xyXG5cdFx0XHRsb2FkX3N0cnVjdHVyZShzKSB7XHJcblx0XHRcdFx0d2luZG93LndwYmNfYmZiPy5sb2FkX3NhdmVkX3N0cnVjdHVyZT8uKCBzICk7XHJcblx0XHRcdH0sXHJcblx0XHRcdC8qKiBAcmV0dXJucyB7SFRNTEVsZW1lbnR8dW5kZWZpbmVkfSAqL1xyXG5cdFx0XHRhZGRfcGFnZSgpIHtcclxuXHRcdFx0XHRyZXR1cm4gd2luZG93LndwYmNfYmZiPy5hZGRfcGFnZT8uKCk7XHJcblx0XHRcdH0sXHJcblx0XHRcdG9uKGV2ZW50X25hbWUsIGhhbmRsZXIpIHtcclxuXHRcdFx0XHR3aW5kb3cud3BiY19iZmI/LmJ1cz8ub24/LiggZXZlbnRfbmFtZSwgaGFuZGxlciApO1xyXG5cdFx0XHR9LFxyXG5cdFx0XHRvZmYoZXZlbnRfbmFtZSwgaGFuZGxlcikge1xyXG5cdFx0XHRcdHdpbmRvdy53cGJjX2JmYj8uYnVzPy5vZmY/LiggZXZlbnRfbmFtZSwgaGFuZGxlciApO1xyXG5cdFx0XHR9LFxyXG5cdFx0XHQvKipcclxuXHRcdFx0ICogRGlzcG9zZSB0aGUgYWN0aXZlIGJ1aWxkZXIgaW5zdGFuY2UuXHJcblx0XHRcdCAqXHJcblx0XHRcdCAqIEByZXR1cm5zIHt2b2lkfVxyXG5cdFx0XHQgKi9cclxuXHRcdFx0ZGVzdHJveSgpIHtcclxuXHRcdFx0XHR3aW5kb3cud3BiY19iZmI/LmRlc3Ryb3k/LigpO1xyXG5cdFx0XHR9LFxyXG5cclxuXHRcdH07XHJcblx0fSkoKTtcclxuXHJcblx0Ly8gQ29udmVuaWVuY2UgaGVscGVycyAoaWRlbXBvdGVudClcclxuXHRpZiAoIHdpbmRvdy53cGJjX2JmYl9hcGkgKSB7XHJcblxyXG5cdFx0Ly8gU3luYzogcmV0dXJucyBpbnN0YW5jZSBpbW1lZGlhdGVseSBvciBudWxsXHJcblx0XHR3aW5kb3cud3BiY19iZmJfYXBpLmdldF9idWlsZGVyID0gd2luZG93LndwYmNfYmZiX2FwaS5nZXRfYnVpbGRlciB8fCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHJldHVybiB3aW5kb3cud3BiY19iZmIgfHwgbnVsbDtcclxuXHRcdH07XHJcblxyXG5cdFx0Ly8gQXN5bmM6IGFsd2F5cyB3YWl0cyBmb3IgcmVhZGluZXNzXHJcblx0XHR3aW5kb3cud3BiY19iZmJfYXBpLmdldF9idWlsZGVyX2FzeW5jID0gd2luZG93LndwYmNfYmZiX2FwaS5nZXRfYnVpbGRlcl9hc3luYyB8fCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHJldHVybiB3aW5kb3cud3BiY19iZmJfYXBpLnJlYWR5LnRoZW4oIGZ1bmN0aW9uIChiKSB7IHJldHVybiBiIHx8IG51bGw7IH0gKTtcclxuXHRcdH07XHJcblxyXG5cdFx0Ly8gT3B0aW9uYWw6IHJ1biBjYWxsYmFjayB3aGVuIHJlYWR5IChubyByZXBlYXRlZCAudGhlbiBldmVyeXdoZXJlKVxyXG5cdFx0d2luZG93LndwYmNfYmZiX2FwaS53aXRoX2J1aWxkZXIgPSB3aW5kb3cud3BiY19iZmJfYXBpLndpdGhfYnVpbGRlciB8fCBmdW5jdGlvbiAoZm4pIHtcclxuXHRcdFx0cmV0dXJuIHdpbmRvdy53cGJjX2JmYl9hcGkucmVhZHkudGhlbiggZnVuY3Rpb24gKGIpIHtcclxuXHRcdFx0XHRpZiAoIGIgJiYgdHlwZW9mIGZuID09PSAnZnVuY3Rpb24nICkgeyBmbiggYiApOyB9XHJcblx0XHRcdFx0cmV0dXJuIGIgfHwgbnVsbDtcclxuXHRcdFx0fSApO1xyXG5cdFx0fTtcclxuXHR9XHJcblxyXG5cclxuXHQvLyBBdXRv4oCRYm9vdHN0cmFwIG9uIERPTSByZWFkeS5cclxuXHQoZnVuY3Rpb24gaW5pdEJ1aWxkZXJXaGVuUmVhZHkoKSB7XHJcblx0XHRjb25zdCBzdGFydCA9ICgpID0+IHtcclxuXHRcdFx0Ly8gQWxsb3cgUEhQIHRvIHBhc3MgaW5pdGlhbCBvcHRpb25zIHRvIGF2b2lkIHNldHRpbmdzIGZsaWNrZXIuXHJcblx0XHRcdC8vIEV4YW1wbGU6IHdpbmRvdy53cGJjX2JmYl9ib290c3RyYXBfb3B0cyA9IHsgcHJldmlld19tb2RlOiB0cnVlLCBjb2xfZ2FwX3BlcmNlbnQ6IDMgfTsuXHJcblx0XHRcdGNvbnN0IGJvb3Rfb3B0cyA9ICh3aW5kb3cud3BiY19iZmJfYm9vdHN0cmFwX29wdHMgJiYgdHlwZW9mIHdpbmRvdy53cGJjX2JmYl9ib290c3RyYXBfb3B0cyA9PT0gJ29iamVjdCcpID8gd2luZG93LndwYmNfYmZiX2Jvb3RzdHJhcF9vcHRzIDoge307XHJcblx0XHRcdHdpbmRvdy5XUEJDX0JGQi5ib290c3RyYXAoIGJvb3Rfb3B0cyApO1xyXG5cdFx0fTtcclxuXHRcdGlmICggZG9jdW1lbnQucmVhZHlTdGF0ZSA9PT0gJ2xvYWRpbmcnICkge1xyXG5cdFx0XHRkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCAnRE9NQ29udGVudExvYWRlZCcsIHN0YXJ0LCB7IG9uY2U6IHRydWUgfSApO1xyXG5cdFx0fSBlbHNlIHtcclxuXHRcdFx0c3RhcnQoKTtcclxuXHRcdH1cclxuXHR9KSgpO1xyXG5cclxuXHQvLyBPbmUtdGltZSBjbGVhbnVwOiBlbnN1cmUgc2VjdGlvbnMgZG9u4oCZdCBoYXZlIHRoZSBmaWVsZCBjbGFzcy4gKG9sZCBtYXJrdXAgaHlnaWVuZSkuXHJcblx0ZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCggJy53cGJjX2JmYl9fc2VjdGlvbi53cGJjX2JmYl9fZmllbGQnICkuZm9yRWFjaCggKGVsKSA9PiBlbC5jbGFzc0xpc3QucmVtb3ZlKCAnd3BiY19iZmJfX2ZpZWxkJyApICk7XHJcblxyXG5cclxuXHQvKipcclxuXHQgKiBFbXB0eS1zcGFjZSBjbGlja3MgLT4gZGlzcGF0Y2ggYSBzaW5nbGUgZXZlbnQ7IGNlbnRyYWwgbGlzdGVuZXIgZG9lcyB0aGUgY2xlYXJpbmcuXHJcblx0ICogT25lIGNlbnRyYWwgbGlzdGVuZXIgcmVhY3RzIHRvIHRoYXQgZXZlbnQgYW5kIGRvZXMgdGhlIGNsZWFyaW5nICsgaW5zcGVjdG9yIHJlc2V0LlxyXG5cdCAqL1xyXG5cdGlmICggd2luZG93LmpRdWVyeSApIHsgalF1ZXJ5KCBmdW5jdGlvbiAoICQgKSB7XHJcblx0XHQvLyBFbGVtZW50cyB3aGVyZSBjbGlja3Mgc2hvdWxkIE5PVCBjbGVhciBzZWxlY3Rpb24uXHJcblx0XHRjb25zdCBLRUVQX0NMSUNLX1NFTCA9IFtcclxuXHRcdFx0Jy53cGJjX2JmYl9fZmllbGQnLFxyXG5cdFx0XHQnLndwYmNfYmZiX19zZWN0aW9uJyxcclxuXHRcdFx0Jy53cGJjX2JmYl9fb3ZlcmxheS1jb250cm9scycsXHJcblx0XHRcdCcud3BiY19iZmJfX2xheW91dF9waWNrZXInLFxyXG5cdFx0XHQnLndwYmNfYmZiX19kcmFnLWhhbmRsZScsXHJcblx0XHRcdC8vIEluc3BlY3RvciAvIHBhbGV0dGUgc3VyZmFjZXMuXHJcblx0XHRcdCcjd3BiY19iZmJfX2luc3BlY3RvcicsICcud3BiY19iZmJfX2luc3BlY3RvcicsXHJcblx0XHRcdCcud3BiY19iZmJfX3BhbmVsX2ZpZWxkX3R5cGVzX191bCcsICcud3BiY19iZmJfX3BhbGV0dGUnLFxyXG5cdFx0XHQvLyBHZW5lcmljIGludGVyYWN0aXZlLlxyXG5cdFx0XHQnaW5wdXQnLCAndGV4dGFyZWEnLCAnc2VsZWN0JywgJ2J1dHRvbicsICdsYWJlbCcsICdhLFtyb2xlPWJ1dHRvbl0sW2NvbnRlbnRlZGl0YWJsZV0nLFxyXG5cdFx0XHQvLyBDb21tb24gcG9wdXBzL3dpZGdldHMuXHJcblx0XHRcdCcudGlwcHktYm94JywgJy5kYXRlcGljaycsICcuc2ltcGxlYmFyLXNjcm9sbGJhcidcclxuXHRcdF0uam9pbiggJywnICk7XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBSZXNldCB0aGUgaW5zcGVjdG9yL3BhbGV0dGUgZW1wdHkgc3RhdGUgVUkuXHJcblx0XHQgKlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdGZ1bmN0aW9uIHJlc2V0SW5zcGVjdG9yVUkoKSB7XHJcblx0XHRcdGNvbnN0ICRhbGwgPSAkKCAnI3dwYmNfYmZiX19pbnNwZWN0b3IsIC53cGJjX2JmYl9faW5zcGVjdG9yLCAud3BiY19iZmJfX3BhbGV0dGUsIC53cGJjX2JmYl9fb3B0aW9uc19wYW5lbCcgKTtcclxuXHRcdFx0aWYgKCAhICRhbGwubGVuZ3RoICkgcmV0dXJuO1xyXG5cdFx0XHQkYWxsLnJlbW92ZUNsYXNzKCAnaGFzLXNlbGVjdGlvbiBpcy1hY3RpdmUnICk7XHJcblx0XHRcdCRhbGwuZWFjaCggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdGNvbnN0ICRwYWwgPSBqUXVlcnkoIHRoaXMgKTtcclxuXHRcdFx0XHQkcGFsLmZpbmQoICdbZGF0YS1mb3ItdWlkXSxbZGF0YS1mb3ItZmllbGRdLFtkYXRhLXBhbmVsPVwiZmllbGRcIl0sW3JvbGU9XCJ0YWJwYW5lbFwiXScgKS5wcm9wKCAnaGlkZGVuJywgdHJ1ZSApLmFkZENsYXNzKCAnaXMtaGlkZGVuJyApO1xyXG5cdFx0XHRcdCRwYWwuZmluZCggJ1tyb2xlPVwidGFiXCJdJyApLmF0dHIoIHsgJ2FyaWEtc2VsZWN0ZWQnOiAnZmFsc2UnLCAndGFiaW5kZXgnOiAnLTEnIH0gKS5yZW1vdmVDbGFzcyggJ2lzLWFjdGl2ZScgKTtcclxuXHRcdFx0XHQkcGFsLmZpbmQoICcud3BiY19iZmJfX2luc3BlY3Rvci1lbXB0eSwgLndwYmNfYmZiX19lbXB0eV9zdGF0ZSwgW2RhdGEtZW1wdHktc3RhdGU9XCJ0cnVlXCJdJyApLnJlbW92ZUF0dHIoICdoaWRkZW4nICkucmVtb3ZlQ2xhc3MoICdpcy1oaWRkZW4nICk7XHJcblx0XHRcdH0gKTtcclxuXHRcdH1cclxuXHJcblx0XHRjb25zdCByb290ID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvciggJy53cGJjX3NldHRpbmdzX3BhZ2VfY29udGVudCcgKTtcclxuXHRcdGlmICggISByb290ICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0LyoqXHJcblx0XHQgKiBIYW5kbGUgY2xlYXItc2VsZWN0aW9uIHJlcXVlc3RzIGZyb20gRVNDL2VtcHR5LXNwYWNlIGFuZCBzeW5jIHdpdGggYnVpbGRlci5cclxuXHRcdCAqXHJcblx0XHQgKiBAcGFyYW0ge0N1c3RvbUV2ZW50fSBldnQgLSBUaGUgZXZlbnQgY2Fycnlpbmcgb3B0aW9uYWwgYGRldGFpbC5zb3VyY2VgLlxyXG5cdFx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0XHQgKi9cclxuXHRcdGZ1bmN0aW9uIGhhbmRsZUNsZWFyU2VsZWN0aW9uKCBldnQgKSB7XHJcblx0XHRcdGNvbnN0IHNyYyA9IGV2dD8uZGV0YWlsPy5zb3VyY2U7XHJcblxyXG5cdFx0XHQvLyBJZiB0aGlzIGlzIHRoZSBidWlsZGVyIHRlbGxpbmcgdXMgaXQgYWxyZWFkeSBjbGVhcmVkIHNlbGVjdGlvbixcclxuXHRcdFx0Ly8ganVzdCBzeW5jIHRoZSBzdXJyb3VuZGluZyBVSSBhbmQgZXhpdC5cclxuXHRcdFx0aWYgKCBzcmMgPT09ICdidWlsZGVyJyApIHtcclxuXHRcdFx0XHRyZXNldEluc3BlY3RvclVJKCk7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyBPdGhlcndpc2UgaXQncyBhIHJlcXVlc3QgdG8gY2xlYXIgKEVTQywgZW1wdHkgc3BhY2UsIGV0Yy4pLlxyXG5cdFx0XHRpZiAoIHdpbmRvdy53cGJjX2JmYl9hcGkgJiYgdHlwZW9mIHdpbmRvdy53cGJjX2JmYl9hcGkuY2xlYXIgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdFx0d2luZG93LndwYmNfYmZiX2FwaS5jbGVhcigpOyAvLyBUaGlzIHdpbGwgZW1pdCB0aGUgJ2J1aWxkZXInIG5vdGlmaWNhdGlvbiBuZXh0LlxyXG5cdFx0XHR9IGVsc2Uge1xyXG5cdFx0XHRcdC8vIEZhbGxiYWNrIGlmIHRoZSBBUEkgaXNuJ3QgYXZhaWxhYmxlLlxyXG5cdFx0XHRcdGpRdWVyeSggJy5pcy1zZWxlY3RlZCwgLndwYmNfYmZiX19maWVsZC0tYWN0aXZlLCAud3BiY19iZmJfX3NlY3Rpb24tLWFjdGl2ZScgKVxyXG5cdFx0XHRcdFx0LnJlbW92ZUNsYXNzKCAnaXMtc2VsZWN0ZWQgd3BiY19iZmJfX2ZpZWxkLS1hY3RpdmUgd3BiY19iZmJfX3NlY3Rpb24tLWFjdGl2ZScgKTtcclxuXHRcdFx0XHRyZXNldEluc3BlY3RvclVJKCk7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHJcblx0XHQvLyBMaXN0ZW4gZ2xvYmFsbHkgZm9yIGNsZWFyLXNlbGVjdGlvbiBub3RpZmljYXRpb25zLlxyXG5cdFx0Y29uc3QgRVYgPSBXUEJDX0JGQl9FdmVudHMgfHwge307XHJcblx0XHRkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCBFVi5DTEVBUl9TRUxFQ1RJT04gfHwgJ3dwYmM6YmZiOmNsZWFyLXNlbGVjdGlvbicsIGhhbmRsZUNsZWFyU2VsZWN0aW9uICk7XHJcblxyXG5cdFx0Ly8gQ2FwdHVyZSBjbGlja3M7IG9ubHkgZGlzcGF0Y2ggdGhlIGV2ZW50IChubyBkaXJlY3QgY2xlYXJpbmcgaGVyZSkuXHJcblx0XHRyb290LmFkZEV2ZW50TGlzdGVuZXIoICdjbGljaycsIGZ1bmN0aW9uICggZSApIHtcclxuXHRcdFx0Y29uc3QgJHQgPSAkKCBlLnRhcmdldCApO1xyXG5cclxuXHRcdFx0Ly8gSWdub3JlIGNsaWNrcyBpbnNpZGUgaW50ZXJhY3RpdmUgLyBidWlsZGVyIGNvbnRyb2xzLlxyXG5cdFx0XHRpZiAoICR0LmNsb3Nlc3QoIEtFRVBfQ0xJQ0tfU0VMICkubGVuZ3RoICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Ly8gSWdub3JlIG1vdXNldXAgYWZ0ZXIgc2VsZWN0aW5nIHRleHQuXHJcblx0XHRcdGlmICggd2luZG93LmdldFNlbGVjdGlvbiAmJiBTdHJpbmcoIHdpbmRvdy5nZXRTZWxlY3Rpb24oKSApLnRyaW0oKSAhPT0gJycgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQvLyBEaXNwYXRjaCB0aGUgc2luZ2xlIGV2ZW50OyBsZXQgdGhlIGxpc3RlbmVyIGRvIHRoZSB3b3JrLlxyXG5cdFx0XHRjb25zdCBldnQgPSBuZXcgQ3VzdG9tRXZlbnQoICd3cGJjOmJmYjpjbGVhci1zZWxlY3Rpb24nLCB7XHJcblx0XHRcdFx0ZGV0YWlsOiB7IHNvdXJjZTogJ2VtcHR5LXNwYWNlLWNsaWNrJywgb3JpZ2luYWxFdmVudDogZSB9XHJcblx0XHRcdH0gKTtcclxuXHRcdFx0ZG9jdW1lbnQuZGlzcGF0Y2hFdmVudCggZXZ0ICk7XHJcblx0XHR9LCB0cnVlICk7XHJcblx0fSApOyB9IC8vIGVuZCBqUXVlcnkgZ3VhcmRcclxuXHJcbn0pKCB3aW5kb3cgKTtcclxuXHJcbi8qKlxyXG4gKiBVc2FnZSBleGFtcGxlczpcclxuICpcclxud2luZG93LndwYmNfYmZiX2FwaS53aXRoX2J1aWxkZXIoZnVuY3Rpb24gKEIpIHtcclxuXHRCLnNldF9wcmV2aWV3X21vZGUoZW5hYmxlZCwgeyByZWJ1aWxkOiB0cnVlLCByZWluaXQ6IHRydWUsIHNvdXJjZTogJ3NldHRpbmdzLWVmZmVjdHMnIH0pO1xyXG59KTtcclxuXHJcbiAqL1xyXG4iXSwibWFwcGluZ3MiOiI7O0FBQUE7QUFDQTtBQUNBOztBQUVBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLFNBQVNBLDZCQUE2QkEsQ0FBQ0MsSUFBSSxFQUFFQyxNQUFNLEVBQUU7RUFDcEQsSUFBSTtJQUNILElBQUssT0FBT0MsTUFBTSxDQUFDQyxXQUFXLEtBQUssVUFBVSxFQUFHO01BQy9DQyxRQUFRLENBQUNDLGFBQWEsQ0FBRSxJQUFJRixXQUFXLENBQUVILElBQUksRUFBRTtRQUFFQyxNQUFNLEVBQUVBLE1BQU0sSUFBSSxDQUFDO01BQUUsQ0FBRSxDQUFFLENBQUM7TUFDM0U7SUFDRDtFQUNELENBQUMsQ0FBQyxPQUFRSyxFQUFFLEVBQUcsQ0FBQztFQUVoQixJQUFJO0lBQ0gsTUFBTUMsRUFBRSxHQUFHSCxRQUFRLENBQUNJLFdBQVcsQ0FBRSxhQUFjLENBQUM7SUFDaERELEVBQUUsQ0FBQ0UsZUFBZSxDQUFFVCxJQUFJLEVBQUUsSUFBSSxFQUFFLElBQUksRUFBRUMsTUFBTSxJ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
