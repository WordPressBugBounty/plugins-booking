"use strict";

/**
 * Booking Calendar — "Save As" modal helper (BFB Admin)
 *
 * - Saves as Regular Form (published) or Template (template).
 * - Forces payload.form_details to JSON built from modal fields:
 *     { title, description, picture_url }
 * - NEVER sends form_details.form_name (prevents reserved/rename path).
 * - Updates thumbnail preview on image select / typing / remove.
 *
 * @file: ../includes/page-form-builder/admin-page-tpl/_out/modal__form_save_as.js
 */

/* global wpbc_admin_show_message */
(function (w, d) {
  'use strict';

  // Shared tiny namespace.
  w.WPBC_BFB_Save_As = w.WPBC_BFB_Save_As || {};
  if (!w.WPBC_BFB_Save_As.LOCK_MAX_MS) {
    w.WPBC_BFB_Save_As.LOCK_MAX_MS = 20000;
  }
  const Core = w.WPBC_BFB_Core = w.WPBC_BFB_Core || {};
  const UI = Core.UI = Core.UI || {};
  UI.Modal_Save_As_Form = UI.Modal_Save_As_Form || {};
  if (UI.Modal_Save_As_Form.__bound) {
    return;
  }
  UI.Modal_Save_As_Form.__bound = true;
  const MODAL_DOM_ID = 'wpbc_bfb_modal__save_as_form';
  const TPL_MODAL_ID = 'wpbc-bfb-tpl-modal-save_as_form';
  const ID_TITLE = 'wpbc_bfb_popup_modal__save_as_form__title';
  const ID_SLUG = 'wpbc_bfb_popup_modal__save_as_form__slug';
  const ID_IMAGE_URL = 'wpbc_bfb_popup_modal__save_as_form__image_url';
  const ID_DESCRIPTION = 'wpbc_bfb_popup_modal__save_as_form__description';
  const NAME_SAVE_TYPE = 'wpbc_bfb_save_as_form__save_type';
  const SEL_CONFIRM = '#' + MODAL_DOM_ID + ' [data-wpbc-bfb-confirm="1"]';
  const SEL_CANCEL = '#' + MODAL_DOM_ID + ' [data-wpbc-bfb-cancel="1"]';
  const SEL_ERROR = '#' + MODAL_DOM_ID + ' [data-wpbc-bfb-error="1"]';
  const SEL_THUMB = '#' + MODAL_DOM_ID + ' [data-wpbc-bfb-thumb="1"]';
  const SEL_CLEAR_IMAGE = '#' + MODAL_DOM_ID + ' [data-wpbc-bfb-clear-image="1"]';
  const ACTION_SAVE_PUBLISHED = 'WPBC_AJX_BFB_SAVE_FORM_CONFIG';
  const ACTION_SAVE_TEMPLATE = 'WPBC_AJX_BFB_SAVE_FORM_CONFIG_TEMPLATE';

  // -----------------------------------------------------------------------------------------------------------------
  // Small helpers
  // -----------------------------------------------------------------------------------------------------------------

  function has_text(v) {
    return !!(v && String(v).trim());
  }
  function get_cfg() {
    return w.WPBC_BFB_Ajax || {};
  }
  function get_el(id) {
    return d.getElementById(id);
  }
  function get_state() {
    const cfg = get_cfg();
    cfg.__wpbc_bfb_save_as_state = cfg.__wpbc_bfb_save_as_state || {
      is_active: false,
      lock_time: 0,
      original_form_name: '',
      target_form_name: '',
      save_type: 'published',
      form_title: '',
      form_description: '',
      form_picture_url: ''
    };
    return cfg.__wpbc_bfb_save_as_state;
  }
  function get_cached_meta() {
    const cfg = get_cfg();
    cfg.__wpbc_bfb_form_meta_cache = cfg.__wpbc_bfb_form_meta_cache || {
      title: '',
      description: '',
      picture_url: ''
    };
    return cfg.__wpbc_bfb_form_meta_cache;
  }
  function set_error(msg) {
    const el = d.querySelector(SEL_ERROR);
    if (!el) {
      return;
    }
    if (has_text(msg)) {
      el.innerHTML = String(msg);
      el.style.display = '';
    } else {
      el.innerHTML = '';
      el.style.display = 'none';
    }
  }
  function set_confirm_enabled(is_enabled) {
    const btn = d.querySelector(SEL_CONFIRM);
    if (!btn) {
      return;
    }
    if (is_enabled) {
      btn.classList.remove('disabled');
      btn.setAttribute('aria-disabled', 'false');
    } else {
      btn.classList.add('disabled');
      btn.setAttribute('aria-disabled', 'true');
    }
  }
  function show_modal(modal_el, focus_return_target) {
    if (UI.Modals && typeof UI.Modals.show === 'function') {
      try {
        UI.Modals.show(modal_el, focus_return_target);
        return;
      } catch (_e) {}
    }
    if (w.jQuery && w.jQuery.fn && typeof w.jQuery.fn.modal === 'function') {
      try {
        w.jQuery(modal_el).modal('show', focus_return_target);
        return;
      } catch (_e2) {}
    }
  }
  function hide_modal(modal_el) {
    if (UI.Modals && typeof UI.Modals.hide === 'function') {
      try {
        UI.Modals.hide(modal_el);
        return;
      } catch (_e) {}
    } else if (w.jQuery && w.jQuery.fn && typeof w.jQuery.fn.modal === 'function') {
      try {
        w.jQuery(modal_el).modal('hide');
      } catch (_e2) {}
    }

    // safety cleanup for stuck backdrop
    try {
      const backdrops = d.querySelectorAll('.modal-backdrop');
      for (let i = 0; i < backdrops.length; i++) {
        backdrops[i].parentNode && backdrops[i].parentNode.removeChild(backdrops[i]);
      }
      if (d.body) {
        d.body.classList.remove('modal-open');
        d.body.style.paddingRight = '';
      }
    } catch (_e3) {}
  }
  function sanitize_key(value) {
    let v = String(value || '').trim().toLowerCase();
    v = v.replace(/[^a-z0-9_]+/g, '_');
    v = v.replace(/_+/g, '_'); // .replace( /^_+|_+$/g, '' );
    if (v && /^[0-9]/.test(v)) {
      v = 'form_' + v;
    }
    return v;
  }
  function slugify_to_key(value) {
    let v = String(value || '').trim().toLowerCase();
    try {
      if (v && v.normalize) {
        v = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      }
    } catch (_e) {}
    v = v.replace(/['"]/g, '');
    v = v.replace(/[^a-z0-9_\-\s]+/g, '');
    v = v.replace(/[\s\-]+/g, '_');
    v = v.replace(/_+/g, '_'); // .replace( /^_+|_+$/g, '' );
    if (v && /^[0-9]/.test(v)) {
      v = 'form_' + v;
    }
    return v;
  }
  function get_save_type() {
    const el = d.querySelector('input[name="' + NAME_SAVE_TYPE + '"]:checked');
    const v = el ? String(el.value || '').toLowerCase() : 'published';
    return v === 'template' ? 'template' : 'published';
  }
  function render_thumb(url) {
    const thumb = d.querySelector(SEL_THUMB);
    if (!thumb) {
      return;
    }
    const safe_url = String(url || '').trim();
    if (safe_url) {
      thumb.innerHTML = '<img src="' + safe_url.replace(/"/g, '&quot;') + '" style="width:100%;height:100%;object-fit:cover;" alt="" />';
    } else {
      thumb.innerHTML = '<span class="description" style="padding:6px;text-align:center;">No Image</span>';
    }
  }
  function collect_payload() {
    const title_el = get_el(ID_TITLE);
    const slug_el = get_el(ID_SLUG);
    const img_el = get_el(ID_IMAGE_URL);
    const desc_el = get_el(ID_DESCRIPTION);
    const title_raw = title_el ? String(title_el.value || '') : '';
    let slug_raw = slug_el ? String(slug_el.value || '') : '';
    slug_raw = sanitize_key(slug_raw);
    return {
      form_title: String(title_raw).trim(),
      form_slug: slug_raw,
      save_type: get_save_type(),
      form_picture_url: img_el ? String(img_el.value || '').trim() : '',
      form_description: desc_el ? String(desc_el.value || '') : ''
    };
  }
  function validate_payload(payload) {
    if (!has_text(payload.form_slug)) {
      return 'Please enter a valid form key (slug).';
    }
    if ('standard' === String(payload.form_slug)) {
      return 'This form key is reserved. Please choose another.';
    }
    return '';
  }
  function build_form_details_json(st) {
    // IMPORTANT: do NOT include form_name here.
    const details = {
      title: String(st.form_title || ''),
      description: String(st.form_description || ''),
      picture_url: String(st.form_picture_url || '')
    };
    try {
      return JSON.stringify(details);
    } catch (_e) {
      return '{"title":"","description":"","picture_url":""}';
    }
  }
  function set_payload_for_save_as(payload, st) {
    const save_type = st.save_type === 'template' ? 'template' : 'published';
    payload.form_name = String(st.target_form_name);
    payload.action = save_type === 'template' ? ACTION_SAVE_TEMPLATE : ACTION_SAVE_PUBLISHED;
    payload.status = save_type === 'template' ? 'template' : 'published';

    // Force meta from modal (always JSON string).
    payload.form_details = build_form_details_json(st);
  }

  // -----------------------------------------------------------------------------------------------------------------
  // Cache current form meta on load (so modal can prefill image/desc).
  // -----------------------------------------------------------------------------------------------------------------
  if (!d.__wpbc_bfb_save_as_meta_cache_bound) {
    d.__wpbc_bfb_save_as_meta_cache_bound = true;
    d.addEventListener('wpbc:bfb:form:ajax_loaded', function (e) {
      try {
        const cfg = get_cfg();
        const detail = e && e.detail ? e.detail : null;
        const data = detail && detail.loaded_data ? detail.loaded_data : null;
        if (!data) {
          return;
        }
        cfg.__wpbc_bfb_form_meta_cache = cfg.__wpbc_bfb_form_meta_cache || {};
        cfg.__wpbc_bfb_form_meta_cache.title = data.title ? String(data.title) : '';
        cfg.__wpbc_bfb_form_meta_cache.description = data.description ? String(data.description) : '';
        cfg.__wpbc_bfb_form_meta_cache.picture_url = data.picture_url ? String(data.picture_url) : '';
      } catch (_e0) {}
    }, true);
  }

  // -----------------------------------------------------------------------------------------------------------------
  // Patch outgoing save payload (hook + last-chance prefilter)
  // -----------------------------------------------------------------------------------------------------------------
  if (!d.__wpbc_bfb_save_as_before_save_bound) {
    d.__wpbc_bfb_save_as_before_save_bound = true;
    d.addEventListener('wpbc:bfb:form:before_save_payload', function (e) {
      const st = get_state();
      if (!st.is_active || !st.target_form_name) {
        return;
      }
      const detail = e && e.detail ? e.detail : null;
      if (!detail || !detail.payload) {
        return;
      }
      set_payload_for_save_as(detail.payload, st);
    }, true);
  }
  if (w.jQuery && !w.WPBC_BFB_Save_As.__ajax_prefilter_bound) {
    w.WPBC_BFB_Save_As.__ajax_prefilter_bound = true;
    const details_name_keys = ['form_details[form_name]', 'form_details[form_slug]', 'form_details[slug]', 'form_details[key]', 'form_name_in_details', 'form_details_form_name'];
    w.jQuery.ajaxPrefilter(function (options, original_options) {
      try {
        const st = get_state();
        if (!st || !st.is_active || !st.target_form_name) {
          return;
        }
        const data = options && options.data !== undefined ? options.data : original_options ? original_options.data : null;
        if (!data) {
          return;
        }
        const action = st.save_type === 'template' ? ACTION_SAVE_TEMPLATE : ACTION_SAVE_PUBLISHED;
        const status = st.save_type === 'template' ? 'template' : 'published';
        const target = String(st.target_form_name);

        // ---------------------------------------------------------------------------------
        // 1) Object payload (classic jQuery style)
        // ---------------------------------------------------------------------------------
        if (typeof data === 'object' && !(w.FormData && data instanceof w.FormData)) {
          const a = String(data.action || '');
          if (a !== ACTION_SAVE_PUBLISHED && a !== ACTION_SAVE_TEMPLATE) {
            return; // do not touch unrelated requests
          }
          data.action = action;
          data.status = status;
          data.form_name = target;

          // IMPORTANT: force JSON string; do NOT allow nested form_details[...] keys.
          data.form_details = build_form_details_json(st);

          // jQuery 4 can pass the object to this prefilter before serializing it.
          details_name_keys.forEach(function (key) {
            delete data[key];
          });
          options.data = data;
          return;
        }

        // ---------------------------------------------------------------------------------
        // 2) FormData payload (some save helpers use it)
        // ---------------------------------------------------------------------------------
        if (w.FormData && data instanceof w.FormData) {
          // best effort: only if it's a save request
          const a = String(data.get ? data.get('action') || '' : '');
          if (a !== ACTION_SAVE_PUBLISHED && a !== ACTION_SAVE_TEMPLATE) {
            return;
          }
          if (typeof data.delete === 'function') {
            details_name_keys.forEach(function (key) {
              data.delete(key);
            });
          }
          if (data.set) {
            data.set('action', action);
            data.set('status', status);
            data.set('form_name', target);
            data.set('form_details', build_form_details_json(st));
          } else {
            // fallback if no .set()
            data.append('action', action);
            data.append('status', status);
            data.append('form_name', target);
            data.append('form_details', build_form_details_json(st));
          }
          options.data = data;
          return;
        }

        // ---------------------------------------------------------------------------------
        // 3) String payload (URL-encoded)  <<< THIS was missing in your current code
        // ---------------------------------------------------------------------------------
        if (typeof data === 'string' && w.URLSearchParams) {
          const p = new URLSearchParams(data);
          const a = String(p.get('action') || '');
          if (a !== ACTION_SAVE_PUBLISHED && a !== ACTION_SAVE_TEMPLATE) {
            return;
          }

          // Kill any nested name keys that PHP would interpret as form_details['form_name'].
          details_name_keys.forEach(function (key) {
            p.delete(key);
          });
          p.set('action', action);
          p.set('status', status);
          p.set('form_name', target);

          // Force JSON string (NO form_name inside).
          p.set('form_details', build_form_details_json(st));
          options.data = p.toString();
        }
      } catch (_e) {}
    });
  }

  // -----------------------------------------------------------------------------------------------------------------
  // Modal: open + bind
  // -----------------------------------------------------------------------------------------------------------------

  function bind_modal_handlers_once(modal_el) {
    if (!modal_el || modal_el.__wpbc_bfb_handlers_bound) {
      return;
    }
    modal_el.__wpbc_bfb_handlers_bound = true;
    const title_el = get_el(ID_TITLE);
    const slug_el = get_el(ID_SLUG);
    const img_el = get_el(ID_IMAGE_URL);
    function update_confirm_state() {
      const p = collect_payload();
      const err = validate_payload(p);
      set_error('');
      set_confirm_enabled(!err);
    }
    if (title_el) {
      title_el.addEventListener('input', function () {
        // only auto-suggest slug if user did not touch slug manually.
        if (slug_el && !modal_el.__wpbc_bfb_manual_slug) {
          const auto_slug = slugify_to_key(title_el.value || '');
          if (auto_slug) {
            slug_el.value = auto_slug;
          }
        }
        update_confirm_state();
      }, true);
    }
    if (slug_el) {
      slug_el.addEventListener('input', function () {
        modal_el.__wpbc_bfb_manual_slug = true;
        const sanitized = sanitize_key(slug_el.value || '');
        if (sanitized !== slug_el.value) {
          slug_el.value = sanitized;
        }
        update_confirm_state();
      }, true);
    }

    // Save type change: does not affect validation, but keep UI consistent.
    modal_el.addEventListener('change', function (e) {
      if (e && e.target && e.target.name === NAME_SAVE_TYPE) {
        update_confirm_state();
      }
    }, true);

    // Image thumb updates (same approach as Add New Form).
    if (img_el) {
      const update_thumb = function () {
        render_thumb(img_el.value || '');
      };
      if (w.jQuery) {
        w.jQuery(img_el).off('wpbc_media_upload_url_set.wpbcBfbSaveAsForm').on('wpbc_media_upload_url_set.wpbcBfbSaveAsForm', update_thumb);
      }
      img_el.addEventListener('wpbc_media_upload_url_set', update_thumb, true);
      img_el.addEventListener('input', update_thumb, true);
      img_el.addEventListener('change', update_thumb, true);
    }

    // Clear image.
    modal_el.addEventListener('click', function (e) {
      if (!e || !e.target || !e.target.closest) {
        return;
      }
      const btn = e.target.closest(SEL_CLEAR_IMAGE);
      if (!btn) {
        return;
      }
      e.preventDefault();
      const img = get_el(ID_IMAGE_URL);
      if (img) {
        img.value = '';
        render_thumb('');

        // keep behavior consistent with uploader listeners
        try {
          const ev = new Event('wpbc_media_upload_url_set');
          img.dispatchEvent(ev);
        } catch (_e0) {}
      }
    }, true);
  }
  function reset_modal_state(modal_el) {
    const title_el = get_el(ID_TITLE);
    const slug_el = get_el(ID_SLUG);
    const img_el = get_el(ID_IMAGE_URL);
    const desc_el = get_el(ID_DESCRIPTION);
    if (title_el) title_el.value = '';
    if (slug_el) slug_el.value = '';
    if (img_el) img_el.value = '';
    if (desc_el) desc_el.value = '';
    const published_radio = d.querySelector('input[name="' + NAME_SAVE_TYPE + '"][value="published"]');
    if (published_radio) {
      published_radio.checked = true;
    }
    if (modal_el) {
      modal_el.__wpbc_bfb_manual_slug = false;
    }
    render_thumb('');
    set_error('');
    set_confirm_enabled(false);
  }
  function prefill_from_cache() {
    const meta = get_cached_meta();
    const title_el = get_el(ID_TITLE);
    const img_el = get_el(ID_IMAGE_URL);
    const desc_el = get_el(ID_DESCRIPTION);

    // Fill only if empty (so re-open after cancel keeps latest cache).
    if (title_el && !has_text(title_el.value) && has_text(meta.title)) {
      title_el.value = String(meta.title);
    }
    if (img_el && !has_text(img_el.value) && has_text(meta.picture_url)) {
      img_el.value = String(meta.picture_url);
    }
    if (desc_el && !has_text(desc_el.value) && has_text(meta.description)) {
      desc_el.value = String(meta.description);
    }
    render_thumb(img_el ? img_el.value : '');
  }

  /**
   * Open Save As and bind callbacks for this form copy.
   * @param {Function} on_confirm Receives the validated Save As payload on confirmation.
   * @param {Function} on_open Receives the dialog element after opening starts.
   * @param {HTMLElement} [focus_return_target] Control to focus after the dialog closes.
   * @returns {void}
   */
  UI.Modal_Save_As_Form.open = function (on_confirm, on_open, focus_return_target) {
    const ref = UI.Templates.ensure_dom_ref_from_wp_template(TPL_MODAL_ID, MODAL_DOM_ID);
    if (!ref || !ref.el) {
      return;
    }
    let modal_el = ref.el;
    if (modal_el && modal_el.id !== MODAL_DOM_ID) {
      const inside = modal_el.querySelector ? modal_el.querySelector('#' + MODAL_DOM_ID) : null;
      if (inside) {
        modal_el = inside;
      }
    }
    if (!modal_el) {
      return;
    }
    if (!d.body.contains(modal_el)) {
      try {
        d.body.appendChild(modal_el);
      } catch (_e0) {}
    }
    modal_el.__wpbc_bfb_save_as_cb = typeof on_confirm === 'function' ? on_confirm : null;
    bind_modal_handlers_once(modal_el);
    reset_modal_state(modal_el);
    prefill_from_cache();
    show_modal(modal_el, focus_return_target);

    // Bind media upload button click inside this modal (same as Add New Form).
    if (w.jQuery) {
      w.jQuery(modal_el).off('click.wpbcMediaSaveAs', '.wpbc_media_upload_button').on('click.wpbcMediaSaveAs', '.wpbc_media_upload_button', function (event) {
        // Use safe typeof check (avoids ReferenceError).
        if (typeof w.wpbc_media_upload_button_clicked === 'function') {
          w.wpbc_media_upload_button_clicked(this, event);
        } else if (typeof wpbc_media_upload_button_clicked === 'function') {
          wpbc_media_upload_button_clicked(this, event);
        } else {
          alert('Warning! This feature is restricted in the public live demo.');
        }
      });
    }
    // Also open media modal when clicking on the thumbnail preview.
    if (w.jQuery) {
      w.jQuery(modal_el).off('click.wpbcMediaSaveAsThumb', '[data-wpbc-bfb-open-media="1"]').on('click.wpbcMediaSaveAsThumb', '[data-wpbc-bfb-open-media="1"]', function (event) {
        // Find the "Select Image" button inside the same modal and trigger uploader on it.
        const btn = modal_el.querySelector ? modal_el.querySelector('.wpbc_media_upload_button') : null;
        if (!btn) {
          return;
        }

        // Use safe typeof check (avoids ReferenceError).
        if (typeof w.wpbc_media_upload_button_clicked === 'function') {
          w.wpbc_media_upload_button_clicked(btn, event);
        } else if (typeof wpbc_media_upload_button_clicked === 'function') {
          wpbc_media_upload_button_clicked(btn, event);
        } else {
          alert('Warning! This feature is restricted in the public live demo.');
        }
      });
    }
    // Focus slug input.
    w.setTimeout(function () {
      const slug_el = get_el(ID_SLUG);
      if (slug_el && slug_el.focus) {
        try {
          slug_el.focus();
        } catch (_e1) {}
        try {
          slug_el.select();
        } catch (_e2) {}
      }
    }, 0);
    if (typeof on_open === 'function') {
      try {
        on_open(modal_el);
      } catch (_e3) {}
    }
  };

  // Confirm / Cancel (delegated).
  d.addEventListener('click', function (e) {
    const modal_el = d.getElementById(MODAL_DOM_ID);
    if (!modal_el || !e || !e.target || !e.target.closest) {
      return;
    }
    const is_confirm = e.target.closest(SEL_CONFIRM);
    if (is_confirm) {
      e.preventDefault();
      if (is_confirm.classList.contains('disabled') || is_confirm.getAttribute('aria-disabled') === 'true') {
        const p0 = collect_payload();
        const err0 = validate_payload(p0);
        if (err0) {
          set_error(err0);
        }
        return;
      }
      const payload = collect_payload();
      const err = validate_payload(payload);
      if (err) {
        set_error(err);
        set_confirm_enabled(false);
        return;
      }
      set_error('');
      const cb = modal_el.__wpbc_bfb_save_as_cb || null;
      modal_el.__wpbc_bfb_save_as_cb = null;
      hide_modal(modal_el);
      if (cb) {
        try {
          cb(payload);
        } catch (_e4) {}
      }
      return;
    }
    const is_cancel = e.target.closest(SEL_CANCEL);
    if (is_cancel) {
      e.preventDefault();
      modal_el.__wpbc_bfb_save_as_cb = null;
      hide_modal(modal_el);
    }
  }, true);
})(window, document);

/**
 * Menu handler: "Save As..."
 *
 * @param {HTMLElement} menu_option_this
 */
function wpbc_bfb__menu_forms__save_as(menu_option_this) {
  var cfg = window.WPBC_BFB_Ajax || {};
  var lock_ms = window.WPBC_BFB_Save_As && window.WPBC_BFB_Save_As.LOCK_MAX_MS ? parseInt(window.WPBC_BFB_Save_As.LOCK_MAX_MS, 10) : 20000;
  var forms_menu = menu_option_this?.closest('.wpbc_ui_el__dropdown');
  var focus_return_target = forms_menu?.querySelector(':scope > [data-toggle="wpbc_dropdown"]') || menu_option_this;
  if (!window.WPBC_BFB_Core || !window.WPBC_BFB_Core.UI || !window.WPBC_BFB_Core.UI.Modal_Save_As_Form) {
    wpbc_admin_show_message('WPBC BFB: Save As modal is not loaded.', 'error', 8000);
    return;
  }
  window.WPBC_BFB_Core.UI.Modal_Save_As_Form.open(function (payload) {
    if (!payload || !payload.form_slug) {
      return;
    }
    if (typeof window.wpbc_bfb__ajax_save_current_form !== 'function') {
      wpbc_admin_show_message('WPBC BFB: save helper missing.', 'error', 10000);
      return;
    }
    var st = cfg.__wpbc_bfb_save_as_state = cfg.__wpbc_bfb_save_as_state || {};

    // Simple lock.
    if (st.is_active) {
      var age = Date.now() - (parseInt(st.lock_time || 0, 10) || 0);
      if (age < lock_ms) {
        wpbc_admin_show_message('Save As is still in progress...', 'warning', 2000, false);
        return;
      }
      st.is_active = false;
    }
    var original_form_name = String(cfg.form_name || 'standard');
    var target_form_name = String(payload.form_slug);
    var save_type = payload.save_type === 'template' ? 'template' : 'published';

    // Activate state used by hook + prefilter.
    st.is_active = true;
    st.lock_time = Date.now();
    st.original_form_name = original_form_name;
    st.target_form_name = target_form_name;
    st.save_type = save_type;

    // Meta (always taken from modal).
    st.form_title = String(payload.form_title || '');
    st.form_description = String(payload.form_description || '');
    st.form_picture_url = String(payload.form_picture_url || '');

    // Switch context so saving targets the new slug.
    cfg.form_name = target_form_name;
    var watchdog_id = setTimeout(function () {
      st.is_active = false;
    }, lock_ms);
    window.wpbc_bfb__ajax_save_current_form(menu_option_this, function (is_saved) {
      try {
        clearTimeout(watchdog_id);
      } catch (_e0) {}
      if (!is_saved) {
        cfg.form_name = original_form_name;
        st.is_active = false;
        return;
      }
      if (save_type === 'template') {
        // keep working on the original
        cfg.form_name = original_form_name;
        wpbc_admin_show_message('Template saved: ' + target_form_name, 'success', 2000, false);
      } else {
        wpbc_admin_show_message('Saved As: ' + target_form_name, 'success', 2000, false);
      }
      st.is_active = false;
    });
  }, function () {
    // Suggest slug based on current form.
    var slug_el = document.getElementById('wpbc_bfb_popup_modal__save_as_form__slug');
    if (!slug_el) {
      return;
    }
    var base = String(cfg.form_name || 'standard');
    var suggested = /_copy(\d+)?$/.test(base) ? base.replace(/_copy(\d+)?$/, function (_m, n) {
      var num = n ? parseInt(n, 10) : 1;
      num = !num || num < 1 ? 1 : num;
      return '_copy' + (num + 1);
    }) : base + '_copy';
    if ('standard' === suggested) {
      suggested = 'standard_copy';
    }
    slug_el.value = suggested;

    // Trigger sanitization + enable confirm.
    try {
      slug_el.dispatchEvent(new Event('input'));
    } catch (_e) {}
  }, focus_return_target);
}
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5jbHVkZXMvcGFnZS1mb3JtLWJ1aWxkZXIvYWRtaW4tcGFnZS10cGwvX291dC9tb2RhbF9fZm9ybV9zYXZlX2FzLmpzIiwibmFtZXMiOlsidyIsImQiLCJXUEJDX0JGQl9TYXZlX0FzIiwiTE9DS19NQVhfTVMiLCJDb3JlIiwiV1BCQ19CRkJfQ29yZSIsIlVJIiwiTW9kYWxfU2F2ZV9Bc19Gb3JtIiwiX19ib3VuZCIsIk1PREFMX0RPTV9JRCIsIlRQTF9NT0RBTF9JRCIsIklEX1RJVExFIiwiSURfU0xVRyIsIklEX0lNQUdFX1VSTCIsIklEX0RFU0NSSVBUSU9OIiwiTkFNRV9TQVZFX1RZUEUiLCJTRUxfQ09ORklSTSIsIlNFTF9DQU5DRUwiLCJTRUxfRVJST1IiLCJTRUxfVEhVTUIiLCJTRUxfQ0xFQVJfSU1BR0UiLCJBQ1RJT05fU0FWRV9QVUJMSVNIRUQiLCJBQ1RJT05fU0FWRV9URU1QTEFURSIsImhhc190ZXh0IiwidiIsIlN0cmluZyIsInRyaW0iLCJnZXRfY2ZnIiwiV1BCQ19CRkJfQWpheCIsImdldF9lbCIsImlkIiwiZ2V0RWxlbWVudEJ5SWQiLCJnZXRfc3RhdGUiLCJjZmciLCJfX3dwYmNfYmZiX3NhdmVfYXNfc3RhdGUiLCJpc19hY3RpdmUiLCJsb2NrX3RpbWUiLCJvcmlnaW5hbF9mb3JtX25hbWUiLCJ0YXJnZXRfZm9ybV9uYW1lIiwic2F2ZV90eXBlIiwiZm9ybV90aXRsZSIsImZvcm1fZGVzY3JpcHRpb24iLCJmb3JtX3BpY3R1cmVfdXJsIiwiZ2V0X2NhY2hlZF9tZXRhIiwiX193cGJjX2JmYl9mb3JtX21ldGFfY2FjaGUiLCJ0aXRsZSIsImRlc2NyaXB0aW9uIiwicGljdHVyZV91cmwiLCJzZXRfZXJyb3IiLCJtc2ciLCJlbCIsInF1ZXJ5U2VsZWN0b3IiLCJpbm5lckhUTUwiLCJzdHlsZSIsImRpc3BsYXkiLCJzZXRfY29uZmlybV9lbmFibGVkIiwiaXNfZW5hYmxlZCIsImJ0biIsImNsYXNzTGlzdCIsInJlbW92ZSIsInNldEF0dHJpYnV0ZSIsImFkZCIsInNob3dfbW9kYWwiLCJtb2RhbF9lbCIsImZvY3VzX3JldHVybl90YXJnZXQiLCJNb2RhbHMiLCJzaG93IiwiX2UiLCJqUXVlcnkiLCJmbiIsIm1vZGFsIiwiX2UyIiwiaGlkZV9tb2RhbCIsImhpZGUiLCJiYWNrZHJvcHMiLCJxdWVyeVNlbGVjdG9yQWxsIiwiaSIsImxlbmd0aCIsInBhcmVudE5vZGUiLCJyZW1vdmVDaGlsZCIsImJvZHkiLCJwYWRkaW5nUmlnaHQiLCJfZTMiLCJzYW5pdGl6ZV9rZXkiLCJ2YWx1ZSIsInRvTG93ZXJDYXNlIiwicmVwbGFjZSIsInRlc3QiLCJzbHVnaWZ5X3RvX2tleSIsIm5vcm1hbGl6ZSIsImdldF9zYXZlX3R5cGUiLCJyZW5kZXJfdGh1bWIiLCJ1cmwiLCJ0aHVtYiIsInNhZmVfdXJsIiwiY29sbGVjdF9wYXlsb2FkIiwidGl0bGVfZWwiLCJzbHVnX2VsIiwiaW1nX2VsIiwiZGVzY19lbCIsInRpdGxlX3JhdyIsInNsdWdfcmF3IiwiZm9ybV9zbHVnIiwidmFsaWRhdGVfcGF5bG9hZCIsInBheWxvYWQiLCJidWlsZF9mb3JtX2RldGFpbHNfanNvbiIsInN0IiwiZGV0YWlscyIsIkpTT04iLCJzdHJpbmdpZnkiLCJzZXRfcGF5bG9hZF9mb3Jfc2F2ZV9hcyIsImZvcm1fbmFtZSIsImFjdGlvbiIsInN0YXR1cyIsImZvcm1fZGV0YWlscyIsIl9fd3BiY19iZmJfc2F2ZV9hc19tZXRhX2NhY2hlX2JvdW5kIiwiYWRkRXZlbnRMaXN0ZW5lciIsImUiLCJkZXRhaWwiLCJkYXRhIiwibG9hZGVkX2RhdGEiLCJfZTAiLCJfX3dwYmNfYmZiX3NhdmVfYXNfYmVmb3JlX3NhdmVfYm91bmQiLCJfX2FqYXhfcHJlZmlsdGVyX2JvdW5kIiwiZGV0YWlsc19uYW1lX2tleXMiLCJhamF4UHJlZmlsdGVyIiwib3B0aW9ucyIsIm9yaWdpbmFsX29wdGlvbnMiLCJ1bmRlZmluZWQiLCJ0YXJnZXQiLCJGb3JtRGF0YSIsImEiLCJmb3JFYWNoIiwia2V5IiwiZ2V0IiwiZGVsZXRlIiwic2V0IiwiYXBwZW5kIiwiVVJMU2VhcmNoUGFyYW1zIiwicCIsInRvU3RyaW5nIiwiYmluZF9tb2RhbF9oYW5kbGVyc19vbmNlIiwiX193cGJjX2JmYl9oYW5kbGVyc19ib3VuZCIsInVwZGF0ZV9jb25maXJtX3N0YXRlIiwiZXJyIiwiX193cGJjX2JmYl9tYW51YWxfc2x1ZyIsImF1dG9fc2x1ZyIsInNhbml0aXplZCIsIm5hbWUiLCJ1cGRhdGVfdGh1bWIiLCJvZmYiLCJvbiIsImNsb3Nlc3QiLCJwcmV2ZW50RGVmYXVsdCIsImltZyIsImV2IiwiRXZlbnQiLCJkaXNwYXRjaEV2ZW50IiwicmVzZXRfbW9kYWxfc3RhdGUiLCJwdWJsaXNoZWRfcmFkaW8iLCJjaGVja2VkIiwicHJlZmlsbF9mcm9tX2NhY2hlIiwibWV0YSIsIm9wZW4iLCJvbl9jb25maXJtIiwib25fb3BlbiIsInJlZiIsIlRlbXBsYXRlcyIsImVuc3VyZV9kb21fcmVmX2Zyb21fd3BfdGVtcGxhdGUiLCJpbnNpZGUiLCJjb250YWlucyIsImFwcGVuZENoaWxkIiwiX193cGJjX2JmYl9zYXZlX2FzX2NiIiwiZXZlbnQiLCJ3cGJjX21lZGlhX3VwbG9hZF9idXR0b25fY2xpY2tlZCIsImFsZXJ0Iiwic2V0VGltZW91dCIsImZvY3VzIiwiX2UxIiwic2VsZWN0IiwiaXNfY29uZmlybSIsImdldEF0dHJpYnV0ZSIsInAwIiwiZXJyMCIsImNiIiwiX2U0IiwiaXNfY2FuY2VsIiwid2luZG93IiwiZG9jdW1lbnQiLCJ3cGJjX2JmYl9fbWVudV9mb3Jtc19fc2F2ZV9hcyIsIm1lbnVfb3B0aW9uX3RoaXMiLCJsb2NrX21zIiwicGFyc2VJbnQiLCJmb3Jtc19tZW51Iiwid3BiY19hZG1pbl9zaG93X21lc3NhZ2UiLCJ3cGJjX2JmYl9fYWpheF9zYXZlX2N1cnJlbnRfZm9ybSIsImFnZSIsIkRhdGUiLCJub3ciLCJ3YXRjaGRvZ19pZCIsImlzX3NhdmVkIiwiY2xlYXJUaW1lb3V0IiwiYmFzZSIsInN1Z2dlc3RlZCIsIl9tIiwibiIsIm51bSJdLCJzb3VyY2VzIjpbImluY2x1ZGVzL3BhZ2UtZm9ybS1idWlsZGVyL2FkbWluLXBhZ2UtdHBsL19zcmMvbW9kYWxfX2Zvcm1fc2F2ZV9hcy5qcyJdLCJzb3VyY2VzQ29udGVudCI6WyIvKipcclxuICogQm9va2luZyBDYWxlbmRhciDigJQgXCJTYXZlIEFzXCIgbW9kYWwgaGVscGVyIChCRkIgQWRtaW4pXHJcbiAqXHJcbiAqIC0gU2F2ZXMgYXMgUmVndWxhciBGb3JtIChwdWJsaXNoZWQpIG9yIFRlbXBsYXRlICh0ZW1wbGF0ZSkuXHJcbiAqIC0gRm9yY2VzIHBheWxvYWQuZm9ybV9kZXRhaWxzIHRvIEpTT04gYnVpbHQgZnJvbSBtb2RhbCBmaWVsZHM6XHJcbiAqICAgICB7IHRpdGxlLCBkZXNjcmlwdGlvbiwgcGljdHVyZV91cmwgfVxyXG4gKiAtIE5FVkVSIHNlbmRzIGZvcm1fZGV0YWlscy5mb3JtX25hbWUgKHByZXZlbnRzIHJlc2VydmVkL3JlbmFtZSBwYXRoKS5cclxuICogLSBVcGRhdGVzIHRodW1ibmFpbCBwcmV2aWV3IG9uIGltYWdlIHNlbGVjdCAvIHR5cGluZyAvIHJlbW92ZS5cclxuICpcclxuICogQGZpbGU6IC4uL2luY2x1ZGVzL3BhZ2UtZm9ybS1idWlsZGVyL2FkbWluLXBhZ2UtdHBsL19vdXQvbW9kYWxfX2Zvcm1fc2F2ZV9hcy5qc1xyXG4gKi9cclxuXHJcbi8qIGdsb2JhbCB3cGJjX2FkbWluX3Nob3dfbWVzc2FnZSAqL1xyXG4oZnVuY3Rpb24gKHcsIGQpIHtcclxuXHQndXNlIHN0cmljdCc7XHJcblxyXG5cdC8vIFNoYXJlZCB0aW55IG5hbWVzcGFjZS5cclxuXHR3LldQQkNfQkZCX1NhdmVfQXMgPSB3LldQQkNfQkZCX1NhdmVfQXMgfHwge307XHJcblx0aWYgKCAhIHcuV1BCQ19CRkJfU2F2ZV9Bcy5MT0NLX01BWF9NUyApIHtcclxuXHRcdHcuV1BCQ19CRkJfU2F2ZV9Bcy5MT0NLX01BWF9NUyA9IDIwMDAwO1xyXG5cdH1cclxuXHJcblx0Y29uc3QgQ29yZSA9ICh3LldQQkNfQkZCX0NvcmUgPSB3LldQQkNfQkZCX0NvcmUgfHwge30pO1xyXG5cdGNvbnN0IFVJICAgPSAoQ29yZS5VSSA9IENvcmUuVUkgfHwge30pO1xyXG5cdFVJLk1vZGFsX1NhdmVfQXNfRm9ybSA9IFVJLk1vZGFsX1NhdmVfQXNfRm9ybSB8fCB7fTtcclxuXHJcblx0aWYgKCBVSS5Nb2RhbF9TYXZlX0FzX0Zvcm0uX19ib3VuZCApIHtcclxuXHRcdHJldHVybjtcclxuXHR9XHJcblx0VUkuTW9kYWxfU2F2ZV9Bc19Gb3JtLl9fYm91bmQgPSB0cnVlO1xyXG5cclxuXHRjb25zdCBNT0RBTF9ET01fSUQgPSAnd3BiY19iZmJfbW9kYWxfX3NhdmVfYXNfZm9ybSc7XHJcblx0Y29uc3QgVFBMX01PREFMX0lEID0gJ3dwYmMtYmZiLXRwbC1tb2RhbC1zYXZlX2FzX2Zvcm0nO1xyXG5cclxuXHRjb25zdCBJRF9USVRMRSAgICAgICA9ICd3cGJjX2JmYl9wb3B1cF9tb2RhbF9fc2F2ZV9hc19mb3JtX190aXRsZSc7XHJcblx0Y29uc3QgSURfU0xVRyAgICAgICAgPSAnd3BiY19iZmJfcG9wdXBfbW9kYWxfX3NhdmVfYXNfZm9ybV9fc2x1Zyc7XHJcblx0Y29uc3QgSURfSU1BR0VfVVJMICAgPSAnd3BiY19iZmJfcG9wdXBfbW9kYWxfX3NhdmVfYXNfZm9ybV9faW1hZ2VfdXJsJztcclxuXHRjb25zdCBJRF9ERVNDUklQVElPTiA9ICd3cGJjX2JmYl9wb3B1cF9tb2RhbF9fc2F2ZV9hc19mb3JtX19kZXNjcmlwdGlvbic7XHJcblxyXG5cdGNvbnN0IE5BTUVfU0FWRV9UWVBFID0gJ3dwYmNfYmZiX3NhdmVfYXNfZm9ybV9fc2F2ZV90eXBlJztcclxuXHJcblx0Y29uc3QgU0VMX0NPTkZJUk0gICAgID0gJyMnICsgTU9EQUxfRE9NX0lEICsgJyBbZGF0YS13cGJjLWJmYi1jb25maXJtPVwiMVwiXSc7XHJcblx0Y29uc3QgU0VMX0NBTkNFTCAgICAgID0gJyMnICsgTU9EQUxfRE9NX0lEICsgJyBbZGF0YS13cGJjLWJmYi1jYW5jZWw9XCIxXCJdJztcclxuXHRjb25zdCBTRUxfRVJST1IgICAgICAgPSAnIycgKyBNT0RBTF9ET01fSUQgKyAnIFtkYXRhLXdwYmMtYmZiLWVycm9yPVwiMVwiXSc7XHJcblx0Y29uc3QgU0VMX1RIVU1CICAgICAgID0gJyMnICsgTU9EQUxfRE9NX0lEICsgJyBbZGF0YS13cGJjLWJmYi10aHVtYj1cIjFcIl0nO1xyXG5cdGNvbnN0IFNFTF9DTEVBUl9JTUFHRSA9ICcjJyArIE1PREFMX0RPTV9JRCArICcgW2RhdGEtd3BiYy1iZmItY2xlYXItaW1hZ2U9XCIxXCJdJztcclxuXHJcblx0Y29uc3QgQUNUSU9OX1NBVkVfUFVCTElTSEVEID0gJ1dQQkNfQUpYX0JGQl9TQVZFX0ZPUk1fQ09ORklHJztcclxuXHRjb25zdCBBQ1RJT05fU0FWRV9URU1QTEFURSAgPSAnV1BCQ19BSlhfQkZCX1NBVkVfRk9STV9DT05GSUdfVEVNUExBVEUnO1xyXG5cclxuXHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG5cdC8vIFNtYWxsIGhlbHBlcnNcclxuXHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG5cclxuXHRmdW5jdGlvbiBoYXNfdGV4dCggdiApIHtcclxuXHRcdHJldHVybiAhISAoIHYgJiYgU3RyaW5nKCB2ICkudHJpbSgpICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfY2ZnKCkge1xyXG5cdFx0cmV0dXJuICggdy5XUEJDX0JGQl9BamF4IHx8IHt9ICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfZWwoIGlkICkge1xyXG5cdFx0cmV0dXJuIGQuZ2V0RWxlbWVudEJ5SWQoIGlkICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfc3RhdGUoKSB7XHJcblx0XHRjb25zdCBjZmcgPSBnZXRfY2ZnKCk7XHJcblx0XHRjZmcuX193cGJjX2JmYl9zYXZlX2FzX3N0YXRlID0gY2ZnLl9fd3BiY19iZmJfc2F2ZV9hc19zdGF0ZSB8fCB7XHJcblx0XHRcdGlzX2FjdGl2ZSAgICAgICAgIDogZmFsc2UsXHJcblx0XHRcdGxvY2tfdGltZSAgICAgICAgIDogMCxcclxuXHRcdFx0b3JpZ2luYWxfZm9ybV9uYW1lOiAnJyxcclxuXHRcdFx0dGFyZ2V0X2Zvcm1fbmFtZSAgOiAnJyxcclxuXHRcdFx0c2F2ZV90eXBlICAgICAgICAgOiAncHVibGlzaGVkJyxcclxuXHRcdFx0Zm9ybV90aXRsZSAgICAgICAgOiAnJyxcclxuXHRcdFx0Zm9ybV9kZXNjcmlwdGlvbiAgOiAnJyxcclxuXHRcdFx0Zm9ybV9waWN0dXJlX3VybCAgOiAnJ1xyXG5cdFx0fTtcclxuXHRcdHJldHVybiBjZmcuX193cGJjX2JmYl9zYXZlX2FzX3N0YXRlO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gZ2V0X2NhY2hlZF9tZXRhKCkge1xyXG5cdFx0Y29uc3QgY2ZnID0gZ2V0X2NmZygpO1xyXG5cdFx0Y2ZnLl9fd3BiY19iZmJfZm9ybV9tZXRhX2NhY2hlID0gY2ZnLl9fd3BiY19iZmJfZm9ybV9tZXRhX2NhY2hlIHx8IHtcclxuXHRcdFx0dGl0bGUgICAgICA6ICcnLFxyXG5cdFx0XHRkZXNjcmlwdGlvbjogJycsXHJcblx0XHRcdHBpY3R1cmVfdXJsOiAnJ1xyXG5cdFx0fTtcclxuXHRcdHJldHVybiBjZmcuX193cGJjX2JmYl9mb3JtX21ldGFfY2FjaGU7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzZXRfZXJyb3IoIG1zZyApIHtcclxuXHRcdGNvbnN0IGVsID0gZC5xdWVyeVNlbGVjdG9yKCBTRUxfRVJST1IgKTtcclxuXHRcdGlmICggISBlbCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cdFx0aWYgKCBoYXNfdGV4dCggbXNnICkgKSB7XHJcblx0XHRcdGVsLmlubmVySFRNTCA9IFN0cmluZyggbXNnICk7XHJcblx0XHRcdGVsLnN0eWxlLmRpc3BsYXkgPSAnJztcclxuXHRcdH0gZWxzZSB7XHJcblx0XHRcdGVsLmlubmVySFRNTCA9ICcnO1xyXG5cdFx0XHRlbC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc2V0X2NvbmZpcm1fZW5hYmxlZCggaXNfZW5hYmxlZCApIHtcclxuXHRcdGNvbnN0IGJ0biA9IGQucXVlcnlTZWxlY3RvciggU0VMX0NPTkZJUk0gKTtcclxuXHRcdGlmICggISBidG4gKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHRcdGlmICggaXNfZW5hYmxlZCApIHtcclxuXHRcdFx0YnRuLmNsYXNzTGlzdC5yZW1vdmUoICdkaXNhYmxlZCcgKTtcclxuXHRcdFx0YnRuLnNldEF0dHJpYnV0ZSggJ2FyaWEtZGlzYWJsZWQnLCAnZmFsc2UnICk7XHJcblx0XHR9IGVsc2Uge1xyXG5cdFx0XHRidG4uY2xhc3NMaXN0LmFkZCggJ2Rpc2FibGVkJyApO1xyXG5cdFx0XHRidG4uc2V0QXR0cmlidXRlKCAnYXJpYS1kaXNhYmxlZCcsICd0cnVlJyApO1xyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc2hvd19tb2RhbCggbW9kYWxfZWwsIGZvY3VzX3JldHVybl90YXJnZXQgKSB7XHJcblx0XHRpZiAoIFVJLk1vZGFscyAmJiB0eXBlb2YgVUkuTW9kYWxzLnNob3cgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdHRyeSB7IFVJLk1vZGFscy5zaG93KCBtb2RhbF9lbCwgZm9jdXNfcmV0dXJuX3RhcmdldCApOyByZXR1cm47IH0gY2F0Y2ggKCBfZSApIHt9XHJcblx0XHR9XHJcblx0XHRpZiAoIHcualF1ZXJ5ICYmIHcualF1ZXJ5LmZuICYmIHR5cGVvZiB3LmpRdWVyeS5mbi5tb2RhbCA9PT0gJ2Z1bmN0aW9uJyApIHtcclxuXHRcdFx0dHJ5IHsgdy5qUXVlcnkoIG1vZGFsX2VsICkubW9kYWwoICdzaG93JywgZm9jdXNfcmV0dXJuX3RhcmdldCApOyByZXR1cm47IH0gY2F0Y2ggKCBfZTIgKSB7fVxyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gaGlkZV9tb2RhbCggbW9kYWxfZWwgKSB7XHJcblx0XHRpZiAoIFVJLk1vZGFscyAmJiB0eXBlb2YgVUkuTW9kYWxzLmhpZGUgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdHRyeSB7IFVJLk1vZGFscy5oaWRlKCBtb2RhbF9lbCApOyByZXR1cm47IH0gY2F0Y2ggKCBfZSApIHt9XHJcblx0XHR9IGVsc2UgaWYgKCB3LmpRdWVyeSAmJiB3LmpRdWVyeS5mbiAmJiB0eXBlb2Ygdy5qUXVlcnkuZm4ubW9kYWwgPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdHRyeSB7IHcualF1ZXJ5KCBtb2RhbF9lbCApLm1vZGFsKCAnaGlkZScgKTsgfSBjYXRjaCAoIF9lMiApIHt9XHJcblx0XHR9XHJcblxyXG5cdFx0Ly8gc2FmZXR5IGNsZWFudXAgZm9yIHN0dWNrIGJhY2tkcm9wXHJcblx0XHR0cnkge1xyXG5cdFx0XHRjb25zdCBiYWNrZHJvcHMgPSBkLnF1ZXJ5U2VsZWN0b3JBbGwoICcubW9kYWwtYmFja2Ryb3AnICk7XHJcblx0XHRcdGZvciAoIGxldCBpID0gMDsgaSA8IGJhY2tkcm9wcy5sZW5ndGg7IGkrKyApIHtcclxuXHRcdFx0XHRiYWNrZHJvcHNbaV0ucGFyZW50Tm9kZSAmJiBiYWNrZHJvcHNbaV0ucGFyZW50Tm9kZS5yZW1vdmVDaGlsZCggYmFja2Ryb3BzW2ldICk7XHJcblx0XHRcdH1cclxuXHRcdFx0aWYgKCBkLmJvZHkgKSB7XHJcblx0XHRcdFx0ZC5ib2R5LmNsYXNzTGlzdC5yZW1vdmUoICdtb2RhbC1vcGVuJyApO1xyXG5cdFx0XHRcdGQuYm9keS5zdHlsZS5wYWRkaW5nUmlnaHQgPSAnJztcclxuXHRcdFx0fVxyXG5cdFx0fSBjYXRjaCAoIF9lMyApIHt9XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzYW5pdGl6ZV9rZXkoIHZhbHVlICkge1xyXG5cdFx0bGV0IHYgPSBTdHJpbmcoIHZhbHVlIHx8ICcnICkudHJpbSgpLnRvTG93ZXJDYXNlKCk7XHJcblx0XHR2ID0gdi5yZXBsYWNlKCAvW15hLXowLTlfXSsvZywgJ18nICk7XHJcblx0XHR2ID0gdi5yZXBsYWNlKCAvXysvZywgJ18nICk7IC8vIC5yZXBsYWNlKCAvXl8rfF8rJC9nLCAnJyApO1xyXG5cdFx0aWYgKCB2ICYmIC9eWzAtOV0vLnRlc3QoIHYgKSApIHtcclxuXHRcdFx0diA9ICdmb3JtXycgKyB2O1xyXG5cdFx0fVxyXG5cdFx0cmV0dXJuIHY7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzbHVnaWZ5X3RvX2tleSggdmFsdWUgKSB7XHJcblx0XHRsZXQgdiA9IFN0cmluZyggdmFsdWUgfHwgJycgKS50cmltKCkudG9Mb3dlckNhc2UoKTtcclxuXHRcdHRyeSB7XHJcblx0XHRcdGlmICggdiAmJiB2Lm5vcm1hbGl6ZSApIHtcclxuXHRcdFx0XHR2ID0gdi5ub3JtYWxpemUoICdORkQnICkucmVwbGFjZSggL1tcXHUwMzAwLVxcdTAzNmZdL2csICcnICk7XHJcblx0XHRcdH1cclxuXHRcdH0gY2F0Y2ggKCBfZSApIHt9XHJcblx0XHR2ID0gdi5yZXBsYWNlKCAvWydcIl0vZywgJycgKTtcclxuXHRcdHYgPSB2LnJlcGxhY2UoIC9bXmEtejAtOV9cXC1cXHNdKy9nLCAnJyApO1xyXG5cdFx0diA9IHYucmVwbGFjZSggL1tcXHNcXC1dKy9nLCAnXycgKTtcclxuXHRcdHYgPSB2LnJlcGxhY2UoIC9fKy9nLCAnXycgKTsgLy8gLnJlcGxhY2UoIC9eXyt8XyskL2csICcnICk7XHJcblx0XHRpZiAoIHYgJiYgL15bMC05XS8udGVzdCggdiApICkge1xyXG5cdFx0XHR2ID0gJ2Zvcm1fJyArIHY7XHJcblx0XHR9XHJcblx0XHRyZXR1cm4gdjtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF9zYXZlX3R5cGUoKSB7XHJcblx0XHRjb25zdCBlbCA9IGQucXVlcnlTZWxlY3RvciggJ2lucHV0W25hbWU9XCInICsgTkFNRV9TQVZFX1RZUEUgKyAnXCJdOmNoZWNrZWQnICk7XHJcblx0XHRjb25zdCB2ICA9IGVsID8gU3RyaW5nKCBlbC52YWx1ZSB8fCAnJyApLnRvTG93ZXJDYXNlKCkgOiAncHVibGlzaGVkJztcclxuXHRcdHJldHVybiAoIHYgPT09ICd0ZW1wbGF0ZScgKSA/ICd0ZW1wbGF0ZScgOiAncHVibGlzaGVkJztcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHJlbmRlcl90aHVtYiggdXJsICkge1xyXG5cdFx0Y29uc3QgdGh1bWIgPSBkLnF1ZXJ5U2VsZWN0b3IoIFNFTF9USFVNQiApO1xyXG5cdFx0aWYgKCAhIHRodW1iICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblx0XHRjb25zdCBzYWZlX3VybCA9IFN0cmluZyggdXJsIHx8ICcnICkudHJpbSgpO1xyXG5cdFx0aWYgKCBzYWZlX3VybCApIHtcclxuXHRcdFx0dGh1bWIuaW5uZXJIVE1MID0gJzxpbWcgc3JjPVwiJyArIHNhZmVfdXJsLnJlcGxhY2UoIC9cIi9nLCAnJnF1b3Q7JyApICsgJ1wiIHN0eWxlPVwid2lkdGg6MTAwJTtoZWlnaHQ6MTAwJTtvYmplY3QtZml0OmNvdmVyO1wiIGFsdD1cIlwiIC8+JztcclxuXHRcdH0gZWxzZSB7XHJcblx0XHRcdHRodW1iLmlubmVySFRNTCA9ICc8c3BhbiBjbGFzcz1cImRlc2NyaXB0aW9uXCIgc3R5bGU9XCJwYWRkaW5nOjZweDt0ZXh0LWFsaWduOmNlbnRlcjtcIj5ObyBJbWFnZTwvc3Bhbj4nO1xyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gY29sbGVjdF9wYXlsb2FkKCkge1xyXG5cdFx0Y29uc3QgdGl0bGVfZWwgPSBnZXRfZWwoIElEX1RJVExFICk7XHJcblx0XHRjb25zdCBzbHVnX2VsICA9IGdldF9lbCggSURfU0xVRyApO1xyXG5cdFx0Y29uc3QgaW1nX2VsICAgPSBnZXRfZWwoIElEX0lNQUdFX1VSTCApO1xyXG5cdFx0Y29uc3QgZGVzY19lbCAgPSBnZXRfZWwoIElEX0RFU0NSSVBUSU9OICk7XHJcblxyXG5cdFx0Y29uc3QgdGl0bGVfcmF3ID0gdGl0bGVfZWwgPyBTdHJpbmcoIHRpdGxlX2VsLnZhbHVlIHx8ICcnICkgOiAnJztcclxuXHRcdGxldCBzbHVnX3JhdyAgICA9IHNsdWdfZWwgPyBTdHJpbmcoIHNsdWdfZWwudmFsdWUgfHwgJycgKSA6ICcnO1xyXG5cdFx0c2x1Z19yYXcgPSBzYW5pdGl6ZV9rZXkoIHNsdWdfcmF3ICk7XHJcblxyXG5cdFx0cmV0dXJuIHtcclxuXHRcdFx0Zm9ybV90aXRsZSAgICAgIDogU3RyaW5nKCB0aXRsZV9yYXcgKS50cmltKCksXHJcblx0XHRcdGZvcm1fc2x1ZyAgICAgICA6IHNsdWdfcmF3LFxyXG5cdFx0XHRzYXZlX3R5cGUgICAgICAgOiBnZXRfc2F2ZV90eXBlKCksXHJcblx0XHRcdGZvcm1fcGljdHVyZV91cmw6IGltZ19lbCA/IFN0cmluZyggaW1nX2VsLnZhbHVlIHx8ICcnICkudHJpbSgpIDogJycsXHJcblx0XHRcdGZvcm1fZGVzY3JpcHRpb246IGRlc2NfZWwgPyBTdHJpbmcoIGRlc2NfZWwudmFsdWUgfHwgJycgKSA6ICcnXHJcblx0XHR9O1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gdmFsaWRhdGVfcGF5bG9hZCggcGF5bG9hZCApIHtcclxuXHRcdGlmICggISBoYXNfdGV4dCggcGF5bG9hZC5mb3JtX3NsdWcgKSApIHtcclxuXHRcdFx0cmV0dXJuICdQbGVhc2UgZW50ZXIgYSB2YWxpZCBmb3JtIGtleSAoc2x1ZykuJztcclxuXHRcdH1cclxuXHRcdGlmICggJ3N0YW5kYXJkJyA9PT0gU3RyaW5nKCBwYXlsb2FkLmZvcm1fc2x1ZyApICkge1xyXG5cdFx0XHRyZXR1cm4gJ1RoaXMgZm9ybSBrZXkgaXMgcmVzZXJ2ZWQuIFBsZWFzZSBjaG9vc2UgYW5vdGhlci4nO1xyXG5cdFx0fVxyXG5cdFx0cmV0dXJuICcnO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gYnVpbGRfZm9ybV9kZXRhaWxzX2pzb24oIHN0ICkge1xyXG5cdFx0Ly8gSU1QT1JUQU5UOiBkbyBOT1QgaW5jbHVkZSBmb3JtX25hbWUgaGVyZS5cclxuXHRcdGNvbnN0IGRldGFpbHMgPSB7XHJcblx0XHRcdHRpdGxlICAgICAgOiBTdHJpbmcoIHN0LmZvcm1fdGl0bGUgfHwgJycgKSxcclxuXHRcdFx0ZGVzY3JpcHRpb246IFN0cmluZyggc3QuZm9ybV9kZXNjcmlwdGlvbiB8fCAnJyApLFxyXG5cdFx0XHRwaWN0dXJlX3VybDogU3RyaW5nKCBzdC5mb3JtX3BpY3R1cmVfdXJsIHx8ICcnIClcclxuXHRcdH07XHJcblx0XHR0cnkge1xyXG5cdFx0XHRyZXR1cm4gSlNPTi5zdHJpbmdpZnkoIGRldGFpbHMgKTtcclxuXHRcdH0gY2F0Y2ggKCBfZSApIHtcclxuXHRcdFx0cmV0dXJuICd7XCJ0aXRsZVwiOlwiXCIsXCJkZXNjcmlwdGlvblwiOlwiXCIsXCJwaWN0dXJlX3VybFwiOlwiXCJ9JztcclxuXHRcdH1cclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHNldF9wYXlsb2FkX2Zvcl9zYXZlX2FzKCBwYXlsb2FkLCBzdCApIHtcclxuXHRcdGNvbnN0IHNhdmVfdHlwZSA9ICggc3Quc2F2ZV90eXBlID09PSAndGVtcGxhdGUnICkgPyAndGVtcGxhdGUnIDogJ3B1Ymxpc2hlZCc7XHJcblxyXG5cdFx0cGF5bG9hZC5mb3JtX25hbWUgPSBTdHJpbmcoIHN0LnRhcmdldF9mb3JtX25hbWUgKTtcclxuXHJcblx0XHRwYXlsb2FkLmFjdGlvbiA9ICggc2F2ZV90eXBlID09PSAndGVtcGxhdGUnICkgPyBBQ1RJT05fU0FWRV9URU1QTEFURSA6IEFDVElPTl9TQVZFX1BVQkxJU0hFRDtcclxuXHRcdHBheWxvYWQuc3RhdHVzID0gKCBzYXZlX3R5cGUgPT09ICd0ZW1wbGF0ZScgKSA/ICd0ZW1wbGF0ZScgOiAncHVibGlzaGVkJztcclxuXHJcblx0XHQvLyBGb3JjZSBtZXRhIGZyb20gbW9kYWwgKGFsd2F5cyBKU09OIHN0cmluZykuXHJcblx0XHRwYXlsb2FkLmZvcm1fZGV0YWlscyA9IGJ1aWxkX2Zvcm1fZGV0YWlsc19qc29uKCBzdCApO1xyXG5cdH1cclxuXHJcblx0Ly8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuXHQvLyBDYWNoZSBjdXJyZW50IGZvcm0gbWV0YSBvbiBsb2FkIChzbyBtb2RhbCBjYW4gcHJlZmlsbCBpbWFnZS9kZXNjKS5cclxuXHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG5cdGlmICggISBkLl9fd3BiY19iZmJfc2F2ZV9hc19tZXRhX2NhY2hlX2JvdW5kICkge1xyXG5cdFx0ZC5fX3dwYmNfYmZiX3NhdmVfYXNfbWV0YV9jYWNoZV9ib3VuZCA9IHRydWU7XHJcblxyXG5cdFx0ZC5hZGRFdmVudExpc3RlbmVyKCAnd3BiYzpiZmI6Zm9ybTphamF4X2xvYWRlZCcsIGZ1bmN0aW9uICggZSApIHtcclxuXHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRjb25zdCBjZmcgPSBnZXRfY2ZnKCk7XHJcblx0XHRcdFx0Y29uc3QgZGV0YWlsID0gZSAmJiBlLmRldGFpbCA/IGUuZGV0YWlsIDogbnVsbDtcclxuXHRcdFx0XHRjb25zdCBkYXRhID0gZGV0YWlsICYmIGRldGFpbC5sb2FkZWRfZGF0YSA/IGRldGFpbC5sb2FkZWRfZGF0YSA6IG51bGw7XHJcblx0XHRcdFx0aWYgKCAhIGRhdGEgKSB7XHJcblx0XHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdGNmZy5fX3dwYmNfYmZiX2Zvcm1fbWV0YV9jYWNoZSA9IGNmZy5fX3dwYmNfYmZiX2Zvcm1fbWV0YV9jYWNoZSB8fCB7fTtcclxuXHRcdFx0XHRjZmcuX193cGJjX2JmYl9mb3JtX21ldGFfY2FjaGUudGl0bGUgICAgICAgPSBkYXRhLnRpdGxlID8gU3RyaW5nKCBkYXRhLnRpdGxlICkgOiAnJztcclxuXHRcdFx0XHRjZmcuX193cGJjX2JmYl9mb3JtX21ldGFfY2FjaGUuZGVzY3JpcHRpb24gPSBkYXRhLmRlc2NyaXB0aW9uID8gU3RyaW5nKCBkYXRhLmRlc2NyaXB0aW9uICkgOiAnJztcclxuXHRcdFx0XHRjZmcuX193cGJjX2JmYl9mb3JtX21ldGFfY2FjaGUucGljdHVyZV91cmwgPSBkYXRhLnBpY3R1cmVfdXJsID8gU3RyaW5nKCBkYXRhLnBpY3R1cmVfdXJsICkgOiAnJztcclxuXHRcdFx0fSBjYXRjaCAoIF9lMCApIHt9XHJcblx0XHR9LCB0cnVlICk7XHJcblx0fVxyXG5cclxuXHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG5cdC8vIFBhdGNoIG91dGdvaW5nIHNhdmUgcGF5bG9hZCAoaG9vayArIGxhc3QtY2hhbmNlIHByZWZpbHRlcilcclxuXHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG5cdGlmICggISBkLl9fd3BiY19iZmJfc2F2ZV9hc19iZWZvcmVfc2F2ZV9ib3VuZCApIHtcclxuXHRcdGQuX193cGJjX2JmYl9zYXZlX2FzX2JlZm9yZV9zYXZlX2JvdW5kID0gdHJ1ZTtcclxuXHJcblx0XHRkLmFkZEV2ZW50TGlzdGVuZXIoICd3cGJjOmJmYjpmb3JtOmJlZm9yZV9zYXZlX3BheWxvYWQnLCBmdW5jdGlvbiAoIGUgKSB7XHJcblxyXG5cdFx0XHRjb25zdCBzdCA9IGdldF9zdGF0ZSgpO1xyXG5cdFx0XHRpZiAoICEgc3QuaXNfYWN0aXZlIHx8ICEgc3QudGFyZ2V0X2Zvcm1fbmFtZSApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGNvbnN0IGRldGFpbCA9IGUgJiYgZS5kZXRhaWwgPyBlLmRldGFpbCA6IG51bGw7XHJcblx0XHRcdGlmICggISBkZXRhaWwgfHwgISBkZXRhaWwucGF5bG9hZCApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdHNldF9wYXlsb2FkX2Zvcl9zYXZlX2FzKCBkZXRhaWwucGF5bG9hZCwgc3QgKTtcclxuXHJcblx0XHR9LCB0cnVlICk7XHJcblx0fVxyXG5cclxuXHRpZiAoIHcualF1ZXJ5ICYmICEgdy5XUEJDX0JGQl9TYXZlX0FzLl9fYWpheF9wcmVmaWx0ZXJfYm91bmQgKSB7XHJcblx0XHR3LldQQkNfQkZCX1NhdmVfQXMuX19hamF4X3ByZWZpbHRlcl9ib3VuZCA9IHRydWU7XHJcblxyXG5cdFx0Y29uc3QgZGV0YWlsc19uYW1lX2tleXMgPSBbXHJcblx0XHRcdCdmb3JtX2RldGFpbHNbZm9ybV9uYW1lXScsXHJcblx0XHRcdCdmb3JtX2RldGFpbHNbZm9ybV9zbHVnXScsXHJcblx0XHRcdCdmb3JtX2RldGFpbHNbc2x1Z10nLFxyXG5cdFx0XHQnZm9ybV9kZXRhaWxzW2tleV0nLFxyXG5cdFx0XHQnZm9ybV9uYW1lX2luX2RldGFpbHMnLFxyXG5cdFx0XHQnZm9ybV9kZXRhaWxzX2Zvcm1fbmFtZSdcclxuXHRcdF07XHJcblxyXG5cdFx0dy5qUXVlcnkuYWpheFByZWZpbHRlciggZnVuY3Rpb24gKCBvcHRpb25zLCBvcmlnaW5hbF9vcHRpb25zICkge1xyXG5cclxuXHRcdFx0dHJ5IHtcclxuXHRcdFx0XHRjb25zdCBzdCA9IGdldF9zdGF0ZSgpO1xyXG5cdFx0XHRcdGlmICggISBzdCB8fCAhIHN0LmlzX2FjdGl2ZSB8fCAhIHN0LnRhcmdldF9mb3JtX25hbWUgKSB7XHJcblx0XHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRjb25zdCBkYXRhID0gKCBvcHRpb25zICYmIG9wdGlvbnMuZGF0YSAhPT0gdW5kZWZpbmVkIClcclxuXHRcdFx0XHRcdD8gb3B0aW9ucy5kYXRhXHJcblx0XHRcdFx0XHQ6ICggb3JpZ2luYWxfb3B0aW9ucyA/IG9yaWdpbmFsX29wdGlvbnMuZGF0YSA6IG51bGwgKTtcclxuXHJcblx0XHRcdFx0aWYgKCAhIGRhdGEgKSB7XHJcblx0XHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRjb25zdCBhY3Rpb24gPSAoIHN0LnNhdmVfdHlwZSA9PT0gJ3RlbXBsYXRlJyApID8gQUNUSU9OX1NBVkVfVEVNUExBVEUgOiBBQ1RJT05fU0FWRV9QVUJMSVNIRUQ7XHJcblx0XHRcdFx0Y29uc3Qgc3RhdHVzID0gKCBzdC5zYXZlX3R5cGUgPT09ICd0ZW1wbGF0ZScgKSA/ICd0ZW1wbGF0ZScgOiAncHVibGlzaGVkJztcclxuXHRcdFx0XHRjb25zdCB0YXJnZXQgPSBTdHJpbmcoIHN0LnRhcmdldF9mb3JtX25hbWUgKTtcclxuXHJcblx0XHRcdFx0Ly8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXHJcblx0XHRcdFx0Ly8gMSkgT2JqZWN0IHBheWxvYWQgKGNsYXNzaWMgalF1ZXJ5IHN0eWxlKVxyXG5cdFx0XHRcdC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG5cdFx0XHRcdGlmICggdHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICEgKCB3LkZvcm1EYXRhICYmIGRhdGEgaW5zdGFuY2VvZiB3LkZvcm1EYXRhICkgKSB7XHJcblxyXG5cdFx0XHRcdFx0Y29uc3QgYSA9IFN0cmluZyggZGF0YS5hY3Rpb24gfHwgJycgKTtcclxuXHRcdFx0XHRcdGlmICggYSAhPT0gQUNUSU9OX1NBVkVfUFVCTElTSEVEICYmIGEgIT09IEFDVElPTl9TQVZFX1RFTVBMQVRFICkge1xyXG5cdFx0XHRcdFx0XHRyZXR1cm47IC8vIGRvIG5vdCB0b3VjaCB1bnJlbGF0ZWQgcmVxdWVzdHNcclxuXHRcdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0XHRkYXRhLmFjdGlvbiAgICA9IGFjdGlvbjtcclxuXHRcdFx0XHRcdGRhdGEuc3RhdHVzICAgID0gc3RhdHVzO1xyXG5cdFx0XHRcdFx0ZGF0YS5mb3JtX25hbWUgPSB0YXJnZXQ7XHJcblxyXG5cdFx0XHRcdFx0Ly8gSU1QT1JUQU5UOiBmb3JjZSBKU09OIHN0cmluZzsgZG8gTk9UIGFsbG93IG5lc3RlZCBmb3JtX2RldGFpbHNbLi4uXSBrZXlzLlxyXG5cdFx0XHRcdFx0ZGF0YS5mb3JtX2RldGFpbHMgPSBidWlsZF9mb3JtX2RldGFpbHNfanNvbiggc3QgKTtcclxuXHJcblx0XHRcdFx0XHQvLyBqUXVlcnkgNCBjYW4gcGFzcyB0aGUgb2JqZWN0IHRvIHRoaXMgcHJlZmlsdGVyIGJlZm9yZSBzZXJpYWxpemluZyBpdC5cclxuXHRcdFx0XHRcdGRldGFpbHNfbmFtZV9rZXlzLmZvckVhY2goIGZ1bmN0aW9uICgga2V5ICkge1xyXG5cdFx0XHRcdFx0XHRkZWxldGUgZGF0YVsga2V5IF07XHJcblx0XHRcdFx0XHR9ICk7XHJcblxyXG5cdFx0XHRcdFx0b3B0aW9ucy5kYXRhID0gZGF0YTtcclxuXHRcdFx0XHRcdHJldHVybjtcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG5cdFx0XHRcdC8vIDIpIEZvcm1EYXRhIHBheWxvYWQgKHNvbWUgc2F2ZSBoZWxwZXJzIHVzZSBpdClcclxuXHRcdFx0XHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuXHRcdFx0XHRpZiAoIHcuRm9ybURhdGEgJiYgZGF0YSBpbnN0YW5jZW9mIHcuRm9ybURhdGEgKSB7XHJcblxyXG5cdFx0XHRcdFx0Ly8gYmVzdCBlZmZvcnQ6IG9ubHkgaWYgaXQncyBhIHNhdmUgcmVxdWVzdFxyXG5cdFx0XHRcdFx0Y29uc3QgYSA9IFN0cmluZyggZGF0YS5nZXQgPyAoZGF0YS5nZXQoJ2FjdGlvbicpIHx8ICcnKSA6ICcnICk7XHJcblx0XHRcdFx0XHRpZiAoIGEgIT09IEFDVElPTl9TQVZFX1BVQkxJU0hFRCAmJiBhICE9PSBBQ1RJT05fU0FWRV9URU1QTEFURSApIHtcclxuXHRcdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRcdGlmICggdHlwZW9mIGRhdGEuZGVsZXRlID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdFx0XHRkZXRhaWxzX25hbWVfa2V5cy5mb3JFYWNoKCBmdW5jdGlvbiAoIGtleSApIHtcclxuXHRcdFx0XHRcdFx0XHRkYXRhLmRlbGV0ZSgga2V5ICk7XHJcblx0XHRcdFx0XHRcdH0gKTtcclxuXHRcdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0XHRpZiAoIGRhdGEuc2V0ICkge1xyXG5cdFx0XHRcdFx0XHRkYXRhLnNldCggJ2FjdGlvbicsIGFjdGlvbiApO1xyXG5cdFx0XHRcdFx0XHRkYXRhLnNldCggJ3N0YXR1cycsIHN0YXR1cyApO1xyXG5cdFx0XHRcdFx0XHRkYXRhLnNldCggJ2Zvcm1fbmFtZScsIHRhcmdldCApO1xyXG5cdFx0XHRcdFx0XHRkYXRhLnNldCggJ2Zvcm1fZGV0YWlscycsIGJ1aWxkX2Zvcm1fZGV0YWlsc19qc29uKCBzdCApICk7XHJcblx0XHRcdFx0XHR9IGVsc2Uge1xyXG5cdFx0XHRcdFx0XHQvLyBmYWxsYmFjayBpZiBubyAuc2V0KClcclxuXHRcdFx0XHRcdFx0ZGF0YS5hcHBlbmQoICdhY3Rpb24nLCBhY3Rpb24gKTtcclxuXHRcdFx0XHRcdFx0ZGF0YS5hcHBlbmQoICdzdGF0dXMnLCBzdGF0dXMgKTtcclxuXHRcdFx0XHRcdFx0ZGF0YS5hcHBlbmQoICdmb3JtX25hbWUnLCB0YXJnZXQgKTtcclxuXHRcdFx0XHRcdFx0ZGF0YS5hcHBlbmQoICdmb3JtX2RldGFpbHMnLCBidWlsZF9mb3JtX2RldGFpbHNfanNvbiggc3QgKSApO1xyXG5cdFx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRcdG9wdGlvbnMuZGF0YSA9IGRhdGE7XHJcblx0XHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuXHRcdFx0XHQvLyAzKSBTdHJpbmcgcGF5bG9hZCAoVVJMLWVuY29kZWQpICA8PDwgVEhJUyB3YXMgbWlzc2luZyBpbiB5b3VyIGN1cnJlbnQgY29kZVxyXG5cdFx0XHRcdC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG5cdFx0XHRcdGlmICggdHlwZW9mIGRhdGEgPT09ICdzdHJpbmcnICYmIHcuVVJMU2VhcmNoUGFyYW1zICkge1xyXG5cclxuXHRcdFx0XHRcdGNvbnN0IHAgPSBuZXcgVVJMU2VhcmNoUGFyYW1zKCBkYXRhICk7XHJcblx0XHRcdFx0XHRjb25zdCBhID0gU3RyaW5nKCBwLmdldCggJ2FjdGlvbicgKSB8fCAnJyApO1xyXG5cclxuXHRcdFx0XHRcdGlmICggYSAhPT0gQUNUSU9OX1NBVkVfUFVCTElTSEVEICYmIGEgIT09IEFDVElPTl9TQVZFX1RFTVBMQVRFICkge1xyXG5cdFx0XHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdFx0Ly8gS2lsbCBhbnkgbmVzdGVkIG5hbWUga2V5cyB0aGF0IFBIUCB3b3VsZCBpbnRlcnByZXQgYXMgZm9ybV9kZXRhaWxzWydmb3JtX25hbWUnXS5cclxuXHRcdFx0XHRcdGRldGFpbHNfbmFtZV9rZXlzLmZvckVhY2goIGZ1bmN0aW9uICgga2V5ICkge1xyXG5cdFx0XHRcdFx0XHRwLmRlbGV0ZSgga2V5ICk7XHJcblx0XHRcdFx0XHR9ICk7XHJcblxyXG5cdFx0XHRcdFx0cC5zZXQoICdhY3Rpb24nLCBhY3Rpb24gKTtcclxuXHRcdFx0XHRcdHAuc2V0KCAnc3RhdHVzJywgc3RhdHVzICk7XHJcblx0XHRcdFx0XHRwLnNldCggJ2Zvcm1fbmFtZScsIHRhcmdldCApO1xyXG5cclxuXHRcdFx0XHRcdC8vIEZvcmNlIEpTT04gc3RyaW5nIChOTyBmb3JtX25hbWUgaW5zaWRlKS5cclxuXHRcdFx0XHRcdHAuc2V0KCAnZm9ybV9kZXRhaWxzJywgYnVpbGRfZm9ybV9kZXRhaWxzX2pzb24oIHN0ICkgKTtcclxuXHJcblx0XHRcdFx0XHRvcHRpb25zLmRhdGEgPSBwLnRvU3RyaW5nKCk7XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0fSBjYXRjaCAoIF9lICkge31cclxuXHRcdH0gKTtcclxuXHR9XHJcblxyXG5cdC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXHJcblx0Ly8gTW9kYWw6IG9wZW4gKyBiaW5kXHJcblx0Ly8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuXHJcblx0ZnVuY3Rpb24gYmluZF9tb2RhbF9oYW5kbGVyc19vbmNlKCBtb2RhbF9lbCApIHtcclxuXHRcdGlmICggISBtb2RhbF9lbCB8fCBtb2RhbF9lbC5fX3dwYmNfYmZiX2hhbmRsZXJzX2JvdW5kICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblx0XHRtb2RhbF9lbC5fX3dwYmNfYmZiX2hhbmRsZXJzX2JvdW5kID0gdHJ1ZTtcclxuXHJcblx0XHRjb25zdCB0aXRsZV9lbCA9IGdldF9lbCggSURfVElUTEUgKTtcclxuXHRcdGNvbnN0IHNsdWdfZWwgID0gZ2V0X2VsKCBJRF9TTFVHICk7XHJcblx0XHRjb25zdCBpbWdfZWwgICA9IGdldF9lbCggSURfSU1BR0VfVVJMICk7XHJcblxyXG5cdFx0ZnVuY3Rpb24gdXBkYXRlX2NvbmZpcm1fc3RhdGUoKSB7XHJcblx0XHRcdGNvbnN0IHAgPSBjb2xsZWN0X3BheWxvYWQoKTtcclxuXHRcdFx0Y29uc3QgZXJyID0gdmFsaWRhdGVfcGF5bG9hZCggcCApO1xyXG5cdFx0XHRzZXRfZXJyb3IoICcnICk7XHJcblx0XHRcdHNldF9jb25maXJtX2VuYWJsZWQoICEgZXJyICk7XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCB0aXRsZV9lbCApIHtcclxuXHRcdFx0dGl0bGVfZWwuYWRkRXZlbnRMaXN0ZW5lciggJ2lucHV0JywgZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdC8vIG9ubHkgYXV0by1zdWdnZXN0IHNsdWcgaWYgdXNlciBkaWQgbm90IHRvdWNoIHNsdWcgbWFudWFsbHkuXHJcblx0XHRcdFx0aWYgKCBzbHVnX2VsICYmICEgbW9kYWxfZWwuX193cGJjX2JmYl9tYW51YWxfc2x1ZyApIHtcclxuXHRcdFx0XHRcdGNvbnN0IGF1dG9fc2x1ZyA9IHNsdWdpZnlfdG9fa2V5KCB0aXRsZV9lbC52YWx1ZSB8fCAnJyApO1xyXG5cdFx0XHRcdFx0aWYgKCBhdXRvX3NsdWcgKSB7XHJcblx0XHRcdFx0XHRcdHNsdWdfZWwudmFsdWUgPSBhdXRvX3NsdWc7XHJcblx0XHRcdFx0XHR9XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdHVwZGF0ZV9jb25maXJtX3N0YXRlKCk7XHJcblx0XHRcdH0sIHRydWUgKTtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIHNsdWdfZWwgKSB7XHJcblx0XHRcdHNsdWdfZWwuYWRkRXZlbnRMaXN0ZW5lciggJ2lucHV0JywgZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdG1vZGFsX2VsLl9fd3BiY19iZmJfbWFudWFsX3NsdWcgPSB0cnVlO1xyXG5cclxuXHRcdFx0XHRjb25zdCBzYW5pdGl6ZWQgPSBzYW5pdGl6ZV9rZXkoIHNsdWdfZWwudmFsdWUgfHwgJycgKTtcclxuXHRcdFx0XHRpZiAoIHNhbml0aXplZCAhPT0gc2x1Z19lbC52YWx1ZSApIHtcclxuXHRcdFx0XHRcdHNsdWdfZWwudmFsdWUgPSBzYW5pdGl6ZWQ7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdHVwZGF0ZV9jb25maXJtX3N0YXRlKCk7XHJcblx0XHRcdH0sIHRydWUgKTtcclxuXHRcdH1cclxuXHJcblx0XHQvLyBTYXZlIHR5cGUgY2hhbmdlOiBkb2VzIG5vdCBhZmZlY3QgdmFsaWRhdGlvbiwgYnV0IGtlZXAgVUkgY29uc2lzdGVudC5cclxuXHRcdG1vZGFsX2VsLmFkZEV2ZW50TGlzdGVuZXIoICdjaGFuZ2UnLCBmdW5jdGlvbiAoIGUgKSB7XHJcblx0XHRcdGlmICggZSAmJiBlLnRhcmdldCAmJiBlLnRhcmdldC5uYW1lID09PSBOQU1FX1NBVkVfVFlQRSApIHtcclxuXHRcdFx0XHR1cGRhdGVfY29uZmlybV9zdGF0ZSgpO1xyXG5cdFx0XHR9XHJcblx0XHR9LCB0cnVlICk7XHJcblxyXG5cdFx0Ly8gSW1hZ2UgdGh1bWIgdXBkYXRlcyAoc2FtZSBhcHByb2FjaCBhcyBBZGQgTmV3IEZvcm0pLlxyXG5cdFx0aWYgKCBpbWdfZWwgKSB7XHJcblx0XHRcdGNvbnN0IHVwZGF0ZV90aHVtYiA9IGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0XHRyZW5kZXJfdGh1bWIoIGltZ19lbC52YWx1ZSB8fCAnJyApO1xyXG5cdFx0XHR9O1xyXG5cclxuXHRcdFx0aWYgKCB3LmpRdWVyeSApIHtcclxuXHRcdFx0XHR3LmpRdWVyeSggaW1nX2VsIClcclxuXHRcdFx0XHRcdC5vZmYoICd3cGJjX21lZGlhX3VwbG9hZF91cmxfc2V0LndwYmNCZmJTYXZlQXNGb3JtJyApXHJcblx0XHRcdFx0XHQub24oICd3cGJjX21lZGlhX3VwbG9hZF91cmxfc2V0LndwYmNCZmJTYXZlQXNGb3JtJywgdXBkYXRlX3RodW1iICk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGltZ19lbC5hZGRFdmVudExpc3RlbmVyKCAnd3BiY19tZWRpYV91cGxvYWRfdXJsX3NldCcsIHVwZGF0ZV90aHVtYiwgdHJ1ZSApO1xyXG5cdFx0XHRpbWdfZWwuYWRkRXZlbnRMaXN0ZW5lciggJ2lucHV0JywgdXBkYXRlX3RodW1iLCB0cnVlICk7XHJcblx0XHRcdGltZ19lbC5hZGRFdmVudExpc3RlbmVyKCAnY2hhbmdlJywgdXBkYXRlX3RodW1iLCB0cnVlICk7XHJcblx0XHR9XHJcblxyXG5cdFx0Ly8gQ2xlYXIgaW1hZ2UuXHJcblx0XHRtb2RhbF9lbC5hZGRFdmVudExpc3RlbmVyKCAnY2xpY2snLCBmdW5jdGlvbiAoIGUgKSB7XHJcblx0XHRcdGlmICggISBlIHx8ICEgZS50YXJnZXQgfHwgISBlLnRhcmdldC5jbG9zZXN0ICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cdFx0XHRjb25zdCBidG4gPSBlLnRhcmdldC5jbG9zZXN0KCBTRUxfQ0xFQVJfSU1BR0UgKTtcclxuXHRcdFx0aWYgKCAhIGJ0biApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHRcdFx0ZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG5cclxuXHRcdFx0Y29uc3QgaW1nID0gZ2V0X2VsKCBJRF9JTUFHRV9VUkwgKTtcclxuXHRcdFx0aWYgKCBpbWcgKSB7XHJcblx0XHRcdFx0aW1nLnZhbHVlID0gJyc7XHJcblx0XHRcdFx0cmVuZGVyX3RodW1iKCAnJyApO1xyXG5cclxuXHRcdFx0XHQvLyBrZWVwIGJlaGF2aW9yIGNvbnNpc3RlbnQgd2l0aCB1cGxvYWRlciBsaXN0ZW5lcnNcclxuXHRcdFx0XHR0cnkge1xyXG5cdFx0XHRcdFx0Y29uc3QgZXYgPSBuZXcgRXZlbnQoICd3cGJjX21lZGlhX3VwbG9hZF91cmxfc2V0JyApO1xyXG5cdFx0XHRcdFx0aW1nLmRpc3BhdGNoRXZlbnQoIGV2ICk7XHJcblx0XHRcdFx0fSBjYXRjaCAoIF9lMCApIHt9XHJcblx0XHRcdH1cclxuXHRcdH0sIHRydWUgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHJlc2V0X21vZGFsX3N0YXRlKCBtb2RhbF9lbCApIHtcclxuXHJcblx0XHRjb25zdCB0aXRsZV9lbCA9IGdldF9lbCggSURfVElUTEUgKTtcclxuXHRcdGNvbnN0IHNsdWdfZWwgID0gZ2V0X2VsKCBJRF9TTFVHICk7XHJcblx0XHRjb25zdCBpbWdfZWwgICA9IGdldF9lbCggSURfSU1BR0VfVVJMICk7XHJcblx0XHRjb25zdCBkZXNjX2VsICA9IGdldF9lbCggSURfREVTQ1JJUFRJT04gKTtcclxuXHJcblx0XHRpZiAoIHRpdGxlX2VsICkgdGl0bGVfZWwudmFsdWUgPSAnJztcclxuXHRcdGlmICggc2x1Z19lbCApICBzbHVnX2VsLnZhbHVlICA9ICcnO1xyXG5cdFx0aWYgKCBpbWdfZWwgKSAgIGltZ19lbC52YWx1ZSAgID0gJyc7XHJcblx0XHRpZiAoIGRlc2NfZWwgKSAgZGVzY19lbC52YWx1ZSAgPSAnJztcclxuXHJcblx0XHRjb25zdCBwdWJsaXNoZWRfcmFkaW8gPSBkLnF1ZXJ5U2VsZWN0b3IoICdpbnB1dFtuYW1lPVwiJyArIE5BTUVfU0FWRV9UWVBFICsgJ1wiXVt2YWx1ZT1cInB1Ymxpc2hlZFwiXScgKTtcclxuXHRcdGlmICggcHVibGlzaGVkX3JhZGlvICkge1xyXG5cdFx0XHRwdWJsaXNoZWRfcmFkaW8uY2hlY2tlZCA9IHRydWU7XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCBtb2RhbF9lbCApIHtcclxuXHRcdFx0bW9kYWxfZWwuX193cGJjX2JmYl9tYW51YWxfc2x1ZyA9IGZhbHNlO1xyXG5cdFx0fVxyXG5cclxuXHRcdHJlbmRlcl90aHVtYiggJycgKTtcclxuXHRcdHNldF9lcnJvciggJycgKTtcclxuXHRcdHNldF9jb25maXJtX2VuYWJsZWQoIGZhbHNlICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBwcmVmaWxsX2Zyb21fY2FjaGUoKSB7XHJcblx0XHRjb25zdCBtZXRhID0gZ2V0X2NhY2hlZF9tZXRhKCk7XHJcblxyXG5cdFx0Y29uc3QgdGl0bGVfZWwgPSBnZXRfZWwoIElEX1RJVExFICk7XHJcblx0XHRjb25zdCBpbWdfZWwgICA9IGdldF9lbCggSURfSU1BR0VfVVJMICk7XHJcblx0XHRjb25zdCBkZXNjX2VsICA9IGdldF9lbCggSURfREVTQ1JJUFRJT04gKTtcclxuXHJcblx0XHQvLyBGaWxsIG9ubHkgaWYgZW1wdHkgKHNvIHJlLW9wZW4gYWZ0ZXIgY2FuY2VsIGtlZXBzIGxhdGVzdCBjYWNoZSkuXHJcblx0XHRpZiAoIHRpdGxlX2VsICYmICEgaGFzX3RleHQoIHRpdGxlX2VsLnZhbHVlICkgJiYgaGFzX3RleHQoIG1ldGEudGl0bGUgKSApIHtcclxuXHRcdFx0dGl0bGVfZWwudmFsdWUgPSBTdHJpbmcoIG1ldGEudGl0bGUgKTtcclxuXHRcdH1cclxuXHRcdGlmICggaW1nX2VsICYmICEgaGFzX3RleHQoIGltZ19lbC52YWx1ZSApICYmIGhhc190ZXh0KCBtZXRhLnBpY3R1cmVfdXJsICkgKSB7XHJcblx0XHRcdGltZ19lbC52YWx1ZSA9IFN0cmluZyggbWV0YS5waWN0dXJlX3VybCApO1xyXG5cdFx0fVxyXG5cdFx0aWYgKCBkZXNjX2VsICYmICEgaGFzX3RleHQoIGRlc2NfZWwudmFsdWUgKSAmJiBoYXNfdGV4dCggbWV0YS5kZXNjcmlwdGlvbiApICkge1xyXG5cdFx0XHRkZXNjX2VsLnZhbHVlID0gU3RyaW5nKCBtZXRhLmRlc2NyaXB0aW9uICk7XHJcblx0XHR9XHJcblxyXG5cdFx0cmVuZGVyX3RodW1iKCBpbWdfZWwgPyBpbWdfZWwudmFsdWUgOiAnJyApO1xyXG5cdH1cclxuXHJcblx0LyoqXHJcblx0ICogT3BlbiBTYXZlIEFzIGFuZCBiaW5kIGNhbGxiYWNrcyBmb3IgdGhpcyBmb3JtIGNvcHkuXHJcblx0ICogQHBhcmFtIHtGdW5jdGlvbn0gb25fY29uZmlybSBSZWNlaXZlcyB0aGUgdmFsaWRhdGVkIFNhdmUgQXMgcGF5bG9hZCBvbiBjb25maXJtYXRpb24uXHJcblx0ICogQHBhcmFtIHtGdW5jdGlvbn0gb25fb3BlbiBSZWNlaXZlcyB0aGUgZGlhbG9nIGVsZW1lbnQgYWZ0ZXIgb3BlbmluZyBzdGFydHMuXHJcblx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gW2ZvY3VzX3JldHVybl90YXJnZXRdIENvbnRyb2wgdG8gZm9jdXMgYWZ0ZXIgdGhlIGRpYWxvZyBjbG9zZXMuXHJcblx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0ICovXHJcblx0VUkuTW9kYWxfU2F2ZV9Bc19Gb3JtLm9wZW4gPSBmdW5jdGlvbiAoIG9uX2NvbmZpcm0sIG9uX29wZW4sIGZvY3VzX3JldHVybl90YXJnZXQgKSB7XHJcblxyXG5cdFx0Y29uc3QgcmVmID0gVUkuVGVtcGxhdGVzLmVuc3VyZV9kb21fcmVmX2Zyb21fd3BfdGVtcGxhdGUoIFRQTF9NT0RBTF9JRCwgTU9EQUxfRE9NX0lEICk7XHJcblx0XHRpZiAoICEgcmVmIHx8ICEgcmVmLmVsICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0bGV0IG1vZGFsX2VsID0gcmVmLmVsO1xyXG5cclxuXHRcdGlmICggbW9kYWxfZWwgJiYgbW9kYWxfZWwuaWQgIT09IE1PREFMX0RPTV9JRCApIHtcclxuXHRcdFx0Y29uc3QgaW5zaWRlID0gbW9kYWxfZWwucXVlcnlTZWxlY3RvciA/IG1vZGFsX2VsLnF1ZXJ5U2VsZWN0b3IoICcjJyArIE1PREFMX0RPTV9JRCApIDogbnVsbDtcclxuXHRcdFx0aWYgKCBpbnNpZGUgKSB7XHJcblx0XHRcdFx0bW9kYWxfZWwgPSBpbnNpZGU7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHRcdGlmICggISBtb2RhbF9lbCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggISBkLmJvZHkuY29udGFpbnMoIG1vZGFsX2VsICkgKSB7XHJcblx0XHRcdHRyeSB7IGQuYm9keS5hcHBlbmRDaGlsZCggbW9kYWxfZWwgKTsgfSBjYXRjaCAoIF9lMCApIHt9XHJcblx0XHR9XHJcblxyXG5cdFx0bW9kYWxfZWwuX193cGJjX2JmYl9zYXZlX2FzX2NiID0gKCB0eXBlb2Ygb25fY29uZmlybSA9PT0gJ2Z1bmN0aW9uJyApID8gb25fY29uZmlybSA6IG51bGw7XHJcblxyXG5cdFx0YmluZF9tb2RhbF9oYW5kbGVyc19vbmNlKCBtb2RhbF9lbCApO1xyXG5cdFx0cmVzZXRfbW9kYWxfc3RhdGUoIG1vZGFsX2VsICk7XHJcblx0XHRwcmVmaWxsX2Zyb21fY2FjaGUoKTtcclxuXHJcblx0XHRzaG93X21vZGFsKCBtb2RhbF9lbCwgZm9jdXNfcmV0dXJuX3RhcmdldCApO1xyXG5cclxuXHRcdC8vIEJpbmQgbWVkaWEgdXBsb2FkIGJ1dHRvbiBjbGljayBpbnNpZGUgdGhpcyBtb2RhbCAoc2FtZSBhcyBBZGQgTmV3IEZvcm0pLlxyXG5cdFx0aWYgKCB3LmpRdWVyeSApIHtcclxuXHRcdFx0dy5qUXVlcnkoIG1vZGFsX2VsIClcclxuXHRcdFx0XHQub2ZmKCAnY2xpY2sud3BiY01lZGlhU2F2ZUFzJywgJy53cGJjX21lZGlhX3VwbG9hZF9idXR0b24nIClcclxuXHRcdFx0XHQub24oICdjbGljay53cGJjTWVkaWFTYXZlQXMnLCAnLndwYmNfbWVkaWFfdXBsb2FkX2J1dHRvbicsIGZ1bmN0aW9uICggZXZlbnQgKSB7XHJcblxyXG5cdFx0XHRcdFx0Ly8gVXNlIHNhZmUgdHlwZW9mIGNoZWNrIChhdm9pZHMgUmVmZXJlbmNlRXJyb3IpLlxyXG5cdFx0XHRcdFx0aWYgKCB0eXBlb2Ygdy53cGJjX21lZGlhX3VwbG9hZF9idXR0b25fY2xpY2tlZCA9PT0gJ2Z1bmN0aW9uJyApIHtcclxuXHRcdFx0XHRcdFx0dy53cGJjX21lZGlhX3VwbG9hZF9idXR0b25fY2xpY2tlZCggdGhpcywgZXZlbnQgKTtcclxuXHRcdFx0XHRcdH0gZWxzZSBpZiAoIHR5cGVvZiB3cGJjX21lZGlhX3VwbG9hZF9idXR0b25fY2xpY2tlZCA9PT0gJ2Z1bmN0aW9uJyApIHtcclxuXHRcdFx0XHRcdFx0d3BiY19tZWRpYV91cGxvYWRfYnV0dG9uX2NsaWNrZWQoIHRoaXMsIGV2ZW50ICk7XHJcblx0XHRcdFx0XHR9IGVsc2Uge1xyXG5cdFx0XHRcdFx0ICAgYWxlcnQoJ1dhcm5pbmchIFRoaXMgZmVhdHVyZSBpcyByZXN0cmljdGVkIGluIHRoZSBwdWJsaWMgbGl2ZSBkZW1vLicgKTtcclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHR9ICk7XHJcblx0XHR9XHJcblx0XHQvLyBBbHNvIG9wZW4gbWVkaWEgbW9kYWwgd2hlbiBjbGlja2luZyBvbiB0aGUgdGh1bWJuYWlsIHByZXZpZXcuXHJcblx0XHRpZiAoIHcualF1ZXJ5ICkge1xyXG5cdFx0XHR3LmpRdWVyeSggbW9kYWxfZWwgKVxyXG5cdFx0XHQgLm9mZiggJ2NsaWNrLndwYmNNZWRpYVNhdmVBc1RodW1iJywgJ1tkYXRhLXdwYmMtYmZiLW9wZW4tbWVkaWE9XCIxXCJdJyApXHJcblx0XHRcdCAub24oICdjbGljay53cGJjTWVkaWFTYXZlQXNUaHVtYicsICdbZGF0YS13cGJjLWJmYi1vcGVuLW1lZGlhPVwiMVwiXScsIGZ1bmN0aW9uIChldmVudCkge1xyXG5cclxuXHRcdFx0XHQgLy8gRmluZCB0aGUgXCJTZWxlY3QgSW1hZ2VcIiBidXR0b24gaW5zaWRlIHRoZSBzYW1lIG1vZGFsIGFuZCB0cmlnZ2VyIHVwbG9hZGVyIG9uIGl0LlxyXG5cdFx0XHRcdCBjb25zdCBidG4gPSBtb2RhbF9lbC5xdWVyeVNlbGVjdG9yID8gbW9kYWxfZWwucXVlcnlTZWxlY3RvciggJy53cGJjX21lZGlhX3VwbG9hZF9idXR0b24nICkgOiBudWxsO1xyXG5cdFx0XHRcdCBpZiAoICEgYnRuICkge1xyXG5cdFx0XHRcdFx0IHJldHVybjtcclxuXHRcdFx0XHQgfVxyXG5cclxuXHRcdFx0XHQgLy8gVXNlIHNhZmUgdHlwZW9mIGNoZWNrIChhdm9pZHMgUmVmZXJlbmNlRXJyb3IpLlxyXG5cdFx0XHRcdCBpZiAoIHR5cGVvZiB3LndwYmNfbWVkaWFfdXBsb2FkX2J1dHRvbl9jbGlja2VkID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdFx0IHcud3BiY19tZWRpYV91cGxvYWRfYnV0dG9uX2NsaWNrZWQoIGJ0biwgZXZlbnQgKTtcclxuXHRcdFx0XHQgfSBlbHNlIGlmICggdHlwZW9mIHdwYmNfbWVkaWFfdXBsb2FkX2J1dHRvbl9jbGlja2VkID09PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdFx0IHdwYmNfbWVkaWFfdXBsb2FkX2J1dHRvbl9jbGlja2VkKCBidG4sIGV2ZW50ICk7XHJcblx0XHRcdFx0IH0gZWxzZSB7XHJcblx0XHRcdFx0ICAgYWxlcnQoJ1dhcm5pbmchIFRoaXMgZmVhdHVyZSBpcyByZXN0cmljdGVkIGluIHRoZSBwdWJsaWMgbGl2ZSBkZW1vLicgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdCB9ICk7XHJcblx0XHR9XHJcblx0XHQvLyBGb2N1cyBzbHVnIGlucHV0LlxyXG5cdFx0dy5zZXRUaW1lb3V0KCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdGNvbnN0IHNsdWdfZWwgPSBnZXRfZWwoIElEX1NMVUcgKTtcclxuXHRcdFx0aWYgKCBzbHVnX2VsICYmIHNsdWdfZWwuZm9jdXMgKSB7XHJcblx0XHRcdFx0dHJ5IHsgc2x1Z19lbC5mb2N1cygpOyB9IGNhdGNoICggX2UxICkge31cclxuXHRcdFx0XHR0cnkgeyBzbHVnX2VsLnNlbGVjdCgpOyB9IGNhdGNoICggX2UyICkge31cclxuXHRcdFx0fVxyXG5cdFx0fSwgMCApO1xyXG5cclxuXHRcdGlmICggdHlwZW9mIG9uX29wZW4gPT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdHRyeSB7IG9uX29wZW4oIG1vZGFsX2VsICk7IH0gY2F0Y2ggKCBfZTMgKSB7fVxyXG5cdFx0fVxyXG5cdH07XHJcblxyXG5cdC8vIENvbmZpcm0gLyBDYW5jZWwgKGRlbGVnYXRlZCkuXHJcblx0ZC5hZGRFdmVudExpc3RlbmVyKCAnY2xpY2snLCBmdW5jdGlvbiAoIGUgKSB7XHJcblxyXG5cdFx0Y29uc3QgbW9kYWxfZWwgPSBkLmdldEVsZW1lbnRCeUlkKCBNT0RBTF9ET01fSUQgKTtcclxuXHRcdGlmICggISBtb2RhbF9lbCB8fCAhIGUgfHwgISBlLnRhcmdldCB8fCAhIGUudGFyZ2V0LmNsb3Nlc3QgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRjb25zdCBpc19jb25maXJtID0gZS50YXJnZXQuY2xvc2VzdCggU0VMX0NPTkZJUk0gKTtcclxuXHRcdGlmICggaXNfY29uZmlybSApIHtcclxuXHRcdFx0ZS5wcmV2ZW50RGVmYXVsdCgpO1xyXG5cclxuXHRcdFx0aWYgKCBpc19jb25maXJtLmNsYXNzTGlzdC5jb250YWlucyggJ2Rpc2FibGVkJyApIHx8IGlzX2NvbmZpcm0uZ2V0QXR0cmlidXRlKCAnYXJpYS1kaXNhYmxlZCcgKSA9PT0gJ3RydWUnICkge1xyXG5cdFx0XHRcdGNvbnN0IHAwID0gY29sbGVjdF9wYXlsb2FkKCk7XHJcblx0XHRcdFx0Y29uc3QgZXJyMCA9IHZhbGlkYXRlX3BheWxvYWQoIHAwICk7XHJcblx0XHRcdFx0aWYgKCBlcnIwICkge1xyXG5cdFx0XHRcdFx0c2V0X2Vycm9yKCBlcnIwICk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Y29uc3QgcGF5bG9hZCA9IGNvbGxlY3RfcGF5bG9hZCgpO1xyXG5cdFx0XHRjb25zdCBlcnIgPSB2YWxpZGF0ZV9wYXlsb2FkKCBwYXlsb2FkICk7XHJcblx0XHRcdGlmICggZXJyICkge1xyXG5cdFx0XHRcdHNldF9lcnJvciggZXJyICk7XHJcblx0XHRcdFx0c2V0X2NvbmZpcm1fZW5hYmxlZCggZmFsc2UgKTtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdHNldF9lcnJvciggJycgKTtcclxuXHJcblx0XHRcdGNvbnN0IGNiID0gbW9kYWxfZWwuX193cGJjX2JmYl9zYXZlX2FzX2NiIHx8IG51bGw7XHJcblx0XHRcdG1vZGFsX2VsLl9fd3BiY19iZmJfc2F2ZV9hc19jYiA9IG51bGw7XHJcblxyXG5cdFx0XHRoaWRlX21vZGFsKCBtb2RhbF9lbCApO1xyXG5cclxuXHRcdFx0aWYgKCBjYiApIHtcclxuXHRcdFx0XHR0cnkgeyBjYiggcGF5bG9hZCApOyB9IGNhdGNoICggX2U0ICkge31cclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0Y29uc3QgaXNfY2FuY2VsID0gZS50YXJnZXQuY2xvc2VzdCggU0VMX0NBTkNFTCApO1xyXG5cdFx0aWYgKCBpc19jYW5jZWwgKSB7XHJcblx0XHRcdGUucHJldmVudERlZmF1bHQoKTtcclxuXHRcdFx0bW9kYWxfZWwuX193cGJjX2JmYl9zYXZlX2FzX2NiID0gbnVsbDtcclxuXHRcdFx0aGlkZV9tb2RhbCggbW9kYWxfZWwgKTtcclxuXHRcdH1cclxuXHJcblx0fSwgdHJ1ZSApO1xyXG5cclxufSggd2luZG93LCBkb2N1bWVudCApKTtcclxuXHJcblxyXG4vKipcclxuICogTWVudSBoYW5kbGVyOiBcIlNhdmUgQXMuLi5cIlxyXG4gKlxyXG4gKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBtZW51X29wdGlvbl90aGlzXHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2JmYl9fbWVudV9mb3Jtc19fc2F2ZV9hcyggbWVudV9vcHRpb25fdGhpcyApIHtcclxuXHJcblx0dmFyIGNmZyA9IHdpbmRvdy5XUEJDX0JGQl9BamF4IHx8IHt9O1xyXG5cdHZhciBsb2NrX21zID0gKCB3aW5kb3cuV1BCQ19CRkJfU2F2ZV9BcyAmJiB3aW5kb3cuV1BCQ19CRkJfU2F2ZV9Bcy5MT0NLX01BWF9NUyApID8gcGFyc2VJbnQoIHdpbmRvdy5XUEJDX0JGQl9TYXZlX0FzLkxPQ0tfTUFYX01TLCAxMCApIDogMjAwMDA7XHJcblx0dmFyIGZvcm1zX21lbnUgPSBtZW51X29wdGlvbl90aGlzPy5jbG9zZXN0KCAnLndwYmNfdWlfZWxfX2Ryb3Bkb3duJyApO1xyXG5cdHZhciBmb2N1c19yZXR1cm5fdGFyZ2V0ID0gZm9ybXNfbWVudT8ucXVlcnlTZWxlY3RvciggJzpzY29wZSA+IFtkYXRhLXRvZ2dsZT1cIndwYmNfZHJvcGRvd25cIl0nICkgfHwgbWVudV9vcHRpb25fdGhpcztcclxuXHJcblx0aWYgKCAhIHdpbmRvdy5XUEJDX0JGQl9Db3JlIHx8ICEgd2luZG93LldQQkNfQkZCX0NvcmUuVUkgfHwgISB3aW5kb3cuV1BCQ19CRkJfQ29yZS5VSS5Nb2RhbF9TYXZlX0FzX0Zvcm0gKSB7XHJcblx0XHR3cGJjX2FkbWluX3Nob3dfbWVzc2FnZSggJ1dQQkMgQkZCOiBTYXZlIEFzIG1vZGFsIGlzIG5vdCBsb2FkZWQuJywgJ2Vycm9yJywgODAwMCApO1xyXG5cdFx0cmV0dXJuO1xyXG5cdH1cclxuXHJcblx0d2luZG93LldQQkNfQkZCX0NvcmUuVUkuTW9kYWxfU2F2ZV9Bc19Gb3JtLm9wZW4oXHJcblx0XHRmdW5jdGlvbiAoIHBheWxvYWQgKSB7XHJcblxyXG5cdFx0XHRpZiAoICEgcGF5bG9hZCB8fCAhIHBheWxvYWQuZm9ybV9zbHVnICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cdFx0XHRpZiAoIHR5cGVvZiB3aW5kb3cud3BiY19iZmJfX2FqYXhfc2F2ZV9jdXJyZW50X2Zvcm0gIT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdFx0d3BiY19hZG1pbl9zaG93X21lc3NhZ2UoICdXUEJDIEJGQjogc2F2ZSBoZWxwZXIgbWlzc2luZy4nLCAnZXJyb3InLCAxMDAwMCApO1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0dmFyIHN0ID0gKCBjZmcuX193cGJjX2JmYl9zYXZlX2FzX3N0YXRlID0gY2ZnLl9fd3BiY19iZmJfc2F2ZV9hc19zdGF0ZSB8fCB7fSApO1xyXG5cclxuXHRcdFx0Ly8gU2ltcGxlIGxvY2suXHJcblx0XHRcdGlmICggc3QuaXNfYWN0aXZlICkge1xyXG5cdFx0XHRcdHZhciBhZ2UgPSBEYXRlLm5vdygpIC0gKCBwYXJzZUludCggc3QubG9ja190aW1lIHx8IDAsIDEwICkgfHwgMCApO1xyXG5cdFx0XHRcdGlmICggYWdlIDwgbG9ja19tcyApIHtcclxuXHRcdFx0XHRcdHdwYmNfYWRtaW5fc2hvd19tZXNzYWdlKCAnU2F2ZSBBcyBpcyBzdGlsbCBpbiBwcm9ncmVzcy4uLicsICd3YXJuaW5nJywgMjAwMCwgZmFsc2UgKTtcclxuXHRcdFx0XHRcdHJldHVybjtcclxuXHRcdFx0XHR9XHJcblx0XHRcdFx0c3QuaXNfYWN0aXZlID0gZmFsc2U7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdHZhciBvcmlnaW5hbF9mb3JtX25hbWUgPSBTdHJpbmcoIGNmZy5mb3JtX25hbWUgfHwgJ3N0YW5kYXJkJyApO1xyXG5cdFx0XHR2YXIgdGFyZ2V0X2Zvcm1fbmFtZSAgID0gU3RyaW5nKCBwYXlsb2FkLmZvcm1fc2x1ZyApO1xyXG5cdFx0XHR2YXIgc2F2ZV90eXBlICAgICAgICAgID0gKCBwYXlsb2FkLnNhdmVfdHlwZSA9PT0gJ3RlbXBsYXRlJyApID8gJ3RlbXBsYXRlJyA6ICdwdWJsaXNoZWQnO1xyXG5cclxuXHRcdFx0Ly8gQWN0aXZhdGUgc3RhdGUgdXNlZCBieSBob29rICsgcHJlZmlsdGVyLlxyXG5cdFx0XHRzdC5pc19hY3RpdmUgICAgICAgICAgPSB0cnVlO1xyXG5cdFx0XHRzdC5sb2NrX3RpbWUgICAgICAgICAgPSBEYXRlLm5vdygpO1xyXG5cdFx0XHRzdC5vcmlnaW5hbF9mb3JtX25hbWUgPSBvcmlnaW5hbF9mb3JtX25hbWU7XHJcblx0XHRcdHN0LnRhcmdldF9mb3JtX25hbWUgICA9IHRhcmdldF9mb3JtX25hbWU7XHJcblx0XHRcdHN0LnNhdmVfdHlwZSAgICAgICAgICA9IHNhdmVfdHlwZTtcclxuXHJcblx0XHRcdC8vIE1ldGEgKGFsd2F5cyB0YWtlbiBmcm9tIG1vZGFsKS5cclxuXHRcdFx0c3QuZm9ybV90aXRsZSAgICAgICAgID0gU3RyaW5nKCBwYXlsb2FkLmZvcm1fdGl0bGUgfHwgJycgKTtcclxuXHRcdFx0c3QuZm9ybV9kZXNjcmlwdGlvbiAgID0gU3RyaW5nKCBwYXlsb2FkLmZvcm1fZGVzY3JpcHRpb24gfHwgJycgKTtcclxuXHRcdFx0c3QuZm9ybV9waWN0dXJlX3VybCAgID0gU3RyaW5nKCBwYXlsb2FkLmZvcm1fcGljdHVyZV91cmwgfHwgJycgKTtcclxuXHJcblx0XHRcdC8vIFN3aXRjaCBjb250ZXh0IHNvIHNhdmluZyB0YXJnZXRzIHRoZSBuZXcgc2x1Zy5cclxuXHRcdFx0Y2ZnLmZvcm1fbmFtZSA9IHRhcmdldF9mb3JtX25hbWU7XHJcblxyXG5cdFx0XHR2YXIgd2F0Y2hkb2dfaWQgPSBzZXRUaW1lb3V0KCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdFx0c3QuaXNfYWN0aXZlID0gZmFsc2U7XHJcblx0XHRcdH0sIGxvY2tfbXMgKTtcclxuXHJcblx0XHRcdHdpbmRvdy53cGJjX2JmYl9fYWpheF9zYXZlX2N1cnJlbnRfZm9ybSggbWVudV9vcHRpb25fdGhpcywgZnVuY3Rpb24gKCBpc19zYXZlZCApIHtcclxuXHJcblx0XHRcdFx0dHJ5IHsgY2xlYXJUaW1lb3V0KCB3YXRjaGRvZ19pZCApOyB9IGNhdGNoICggX2UwICkge31cclxuXHJcblx0XHRcdFx0aWYgKCAhIGlzX3NhdmVkICkge1xyXG5cdFx0XHRcdFx0Y2ZnLmZvcm1fbmFtZSA9IG9yaWdpbmFsX2Zvcm1fbmFtZTtcclxuXHRcdFx0XHRcdHN0LmlzX2FjdGl2ZSA9IGZhbHNlO1xyXG5cdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0aWYgKCBzYXZlX3R5cGUgPT09ICd0ZW1wbGF0ZScgKSB7XHJcblx0XHRcdFx0XHQvLyBrZWVwIHdvcmtpbmcgb24gdGhlIG9yaWdpbmFsXHJcblx0XHRcdFx0XHRjZmcuZm9ybV9uYW1lID0gb3JpZ2luYWxfZm9ybV9uYW1lO1xyXG5cdFx0XHRcdFx0d3BiY19hZG1pbl9zaG93X21lc3NhZ2UoICdUZW1wbGF0ZSBzYXZlZDogJyArIHRhcmdldF9mb3JtX25hbWUsICdzdWNjZXNzJywgMjAwMCwgZmFsc2UgKTtcclxuXHRcdFx0XHR9IGVsc2Uge1xyXG5cdFx0XHRcdFx0d3BiY19hZG1pbl9zaG93X21lc3NhZ2UoICdTYXZlZCBBczogJyArIHRhcmdldF9mb3JtX25hbWUsICdzdWNjZXNzJywgMjAwMCwgZmFsc2UgKTtcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdHN0LmlzX2FjdGl2ZSA9IGZhbHNlO1xyXG5cdFx0XHR9ICk7XHJcblx0XHR9LFxyXG5cdFx0ZnVuY3Rpb24gKCkge1xyXG5cdFx0XHQvLyBTdWdnZXN0IHNsdWcgYmFzZWQgb24gY3VycmVudCBmb3JtLlxyXG5cdFx0XHR2YXIgc2x1Z19lbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCAnd3BiY19iZmJfcG9wdXBfbW9kYWxfX3NhdmVfYXNfZm9ybV9fc2x1ZycgKTtcclxuXHRcdFx0aWYgKCAhIHNsdWdfZWwgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHR2YXIgYmFzZSA9IFN0cmluZyggY2ZnLmZvcm1fbmFtZSB8fCAnc3RhbmRhcmQnICk7XHJcblx0XHRcdHZhciBzdWdnZXN0ZWQgPSAvX2NvcHkoXFxkKyk/JC8udGVzdCggYmFzZSApXHJcblx0XHRcdFx0PyBiYXNlLnJlcGxhY2UoIC9fY29weShcXGQrKT8kLywgZnVuY3Rpb24gKCBfbSwgbiApIHtcclxuXHRcdFx0XHRcdHZhciBudW0gPSBuID8gcGFyc2VJbnQoIG4sIDEwICkgOiAxO1xyXG5cdFx0XHRcdFx0bnVtID0gKCAhIG51bSB8fCBudW0gPCAxICkgPyAxIDogbnVtO1xyXG5cdFx0XHRcdFx0cmV0dXJuICdfY29weScgKyAoIG51bSArIDEgKTtcclxuXHRcdFx0XHR9IClcclxuXHRcdFx0XHQ6ICggYmFzZSArICdfY29weScgKTtcclxuXHJcblx0XHRcdGlmICggJ3N0YW5kYXJkJyA9PT0gc3VnZ2VzdGVkICkge1xyXG5cdFx0XHRcdHN1Z2dlc3RlZCA9ICdzdGFuZGFyZF9jb3B5JztcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0c2x1Z19lbC52YWx1ZSA9IHN1Z2dlc3RlZDtcclxuXHJcblx0XHRcdC8vIFRyaWdnZXIgc2FuaXRpemF0aW9uICsgZW5hYmxlIGNvbmZpcm0uXHJcblx0XHRcdHRyeSB7IHNsdWdfZWwuZGlzcGF0Y2hFdmVudCggbmV3IEV2ZW50KCAnaW5wdXQnICkgKTsgfSBjYXRjaCAoIF9lICkge31cclxuXHRcdH0sXHJcblx0XHRmb2N1c19yZXR1cm5fdGFyZ2V0XHJcblx0KTtcclxufVxyXG4iXSwibWFwcGluZ3MiOiI7O0FBQUE7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTs7QUFFQTtBQUNDLFdBQVVBLENBQUMsRUFBRUMsQ0FBQyxFQUFFO0VBQ2hCLFlBQVk7O0VBRVo7RUFDQUQsQ0FBQyxDQUFDRSxnQkFBZ0IsR0FBR0YsQ0FBQyxDQUFDRSxnQkFBZ0IsSUFBSSxDQUFDLENBQUM7RUFDN0MsSUFBSyxDQUFFRixDQUFDLENBQUNFLGdCQUFnQixDQUFDQyxXQUFXLEVBQUc7SUFDdkNILENBQUMsQ0FBQ0UsZ0JBQWdCLENBQUNDLFdBQVcsR0FBRyxLQUFLO0VBQ3ZDO0VBRUEsTUFBTUMsSUFBSSxHQUFJSixDQUFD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
