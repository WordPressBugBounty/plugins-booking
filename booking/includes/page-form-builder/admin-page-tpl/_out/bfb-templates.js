"use strict";

/**
 * Booking Calendar — WP template helpers (BFB Admin)
 *
 * Provides a tiny wrapper around wp.template() and a safe "ensure in DOM" helper
 * for templates that produce modal markup or other admin UI.
 *
 * Exposes under:
 *   WPBC_BFB_Core.UI.Templates:
 *     - render_wp_template( template_id, data )
 *     - ensure_dom_from_wp_template( template_id, dom_id?, data? )
 *     - ensure_dom_ref_from_wp_template( template_id, dom_id?, data? )
 *
 * Back-compat aliases (optional):
 *     - render()
 *     - ensure_dom()
 *     - ensure_dom_ref()
 * @file ../includes/page-form-builder/admin-page-tpl/_out/bfb-templates.js
 */
(function (w, d) {
  'use strict';

  const Core = w.WPBC_BFB_Core = w.WPBC_BFB_Core || {};
  const UI = Core.UI = Core.UI || {};

  /**
   * Namespace for template helpers.
   */
  const Templates = UI.Templates = UI.Templates || {};

  /**
   * Escape an id for querySelector usage.
   *
   * @param {string} s
   * @returns {string}
   */
  function css_escape(s) {
    s = String(s || '');
    if (w.CSS && typeof w.CSS.escape === 'function') {
      return w.CSS.escape(s);
    }
    return s.replace(/([^\w-])/g, '\\$1');
  }

  /**
   * Try to obtain wp.template render function.
   *
   * @param {string} template_id
   * @returns {Function|null}
   */
  function get_wp_template_fn(template_id) {
    try {
      if (!w.wp || typeof w.wp.template !== 'function') {
        return null;
      }
      const fn = w.wp.template(String(template_id || ''));
      return typeof fn === 'function' ? fn : null;
    } catch (_e) {
      return null;
    }
  }

  /**
   * Render wp.template() safely.
   *
   * Note: template_id is the id WITHOUT the "tmpl-" prefix.
   *
   * @param {string} template_id
   * @param {Object} [data]
   * @returns {string} HTML string or empty string on failure
   */
  function render_wp_template(template_id, data) {
    const fn = get_wp_template_fn(template_id);
    if (!fn) {
      return '';
    }
    try {
      return String(fn(data || {}));
    } catch (_e) {
      return '';
    }
  }

  /**
   * Parse arguments for ensure_dom_from_wp_template() supporting both signatures:
   *   - (template_id, dom_id, data)
   *   - (template_id, data)          // dom_id omitted
   *
   * @param {string|Object} dom_id_or_data
   * @param {Object} data
   * @returns {{dom_id:string, tpl_data:Object}}
   */
  function normalize_dom_args(dom_id_or_data, data) {
    // If 2nd arg is plain object => treat as data, no explicit dom_id.
    if (dom_id_or_data && typeof dom_id_or_data === 'object' && !Array.isArray(dom_id_or_data)) {
      return {
        dom_id: '',
        tpl_data: dom_id_or_data || {}
      };
    }
    return {
      dom_id: String(dom_id_or_data || ''),
      tpl_data: data || {}
    };
  }

  /**
   * Find an id on the root element or inside its subtree.
   * Used to avoid inserting duplicates when template HTML already has an id.
   *
   * @param {HTMLElement} root
   * @returns {string}
   */
  function detect_first_id(root) {
    try {
      const direct = String(root.id || root.getAttribute('id') || '');
      if (direct) {
        return direct;
      }
      const first_with_id = root.querySelector ? root.querySelector('[id]') : null;
      return first_with_id ? String(first_with_id.id || '') : '';
    } catch (_e) {
      return '';
    }
  }

  /**
   * Ensure the returned node has a stable id (only if it doesn't have one).
   *
   * @param {HTMLElement} el
   * @param {string} preferred_id
   * @param {string} fallback_id
   * @returns {void}
   */
  function ensure_element_id(el, preferred_id, fallback_id) {
    if (!el || el.id) {
      return;
    }
    const base = String(preferred_id || fallback_id || '');
    if (!base) {
      return;
    }
    let candidate = base;
    let i = 2;
    while (d.getElementById(candidate) && d.getElementById(candidate) !== el) {
      candidate = base + '-' + i++;
    }
    try {
      el.id = candidate;
    } catch (_e) {}
  }

  /**
   * Ensure a rendered template element exists in DOM (lazy insert).
   *
   * Behavior:
   * - If dom_id is provided and exists => returns that existing node.
   * - Otherwise renders the template and inserts its first root node into DOM.
   * - If the rendered root (or its subtree) already has an id that exists in DOM,
   *   return the existing element instead of inserting a duplicate.
   * - Returns the requested dom_id element if possible, else the inserted root.
   *
   * @param {string} template_id
   * @param {string|Object} [dom_id_or_data]
   * @param {Object} [data]
   * @returns {HTMLElement|null}
   */
  function ensure_dom_from_wp_template(template_id, dom_id_or_data, data) {
    const args = normalize_dom_args(dom_id_or_data, data);
    const dom_id = args.dom_id;
    const tpl_data = args.tpl_data;

    // 1) If caller asked for a specific dom_id and it's already in DOM, return it.
    if (dom_id) {
      const existing = d.getElementById(dom_id);
      if (existing) {
        return existing;
      }
    }

    // 2) Render template HTML.
    const html = render_wp_template(template_id, tpl_data);
    if (!html) {
      return null;
    }

    // 3) Convert HTML -> element (first root node).
    const wrap = d.createElement('div');
    wrap.innerHTML = String(html).trim();
    const root = wrap.firstElementChild;
    if (!root) {
      return null;
    }

    // 4) Avoid duplicate IDs:
    //    If template contains an id (root or subtree) and that id already exists in DOM,
    //    return the existing element instead of inserting a duplicate.
    const detected_id = detect_first_id(root);
    if (!dom_id && detected_id) {
      const existing_by_detected = d.getElementById(detected_id);
      if (existing_by_detected) return existing_by_detected;
    }

    // 5) Insert into DOM.
    (d.body || d.documentElement).appendChild(root);

    // 6) Return requested target:
    //    - If dom_id provided: try getElementById(dom_id), else try querySelector inside root, else root.
    let ret = root;
    if (dom_id) {
      ret = d.getElementById(dom_id) || root;
      if (ret === root) {
        try {
          const inside = root.querySelector('#' + css_escape(dom_id));
          if (inside) ret = inside;
        } catch (_e) {}
      }
    }

    // 7) Make sure returned node has an id (useful for modal show/hide).
    ensure_element_id(ret, dom_id, detected_id || 'wpbc_tpl_' + String(template_id || 'tpl'));

    // 8) Post-render normalizers (safe no-op if not defined yet).
    try {
      if (UI.apply_post_render) {
        UI.apply_post_render(ret);
      }
    } catch (_e) {}
    return ret;
  }

  /**
   * Same as ensure_dom_from_wp_template(), but returns both element and resolved id.
   *
   * @param {string} template_id
   * @param {string|Object} [dom_id_or_data]
   * @param {Object} [data]
   * @returns {{id:string, el:HTMLElement}|null}
   */
  function ensure_dom_ref_from_wp_template(template_id, dom_id_or_data, data) {
    const el = ensure_dom_from_wp_template(template_id, dom_id_or_data, data);
    if (!el) return null;
    return {
      id: String(el.id || ''),
      el
    };
  }

  // -------------------------------------------------------------------------
  // Public API (clear names)
  // -------------------------------------------------------------------------

  Templates.render_wp_template = render_wp_template;
  Templates.ensure_dom_from_wp_template = ensure_dom_from_wp_template;
  Templates.ensure_dom_ref_from_wp_template = ensure_dom_ref_from_wp_template;

  // Keep escape available (useful for callers that need selector-safe ids).
  Templates.css_escape = css_escape;

  // Also keep your existing UI.* aliases if other files already call these:.
  UI.render_wp_template = Templates.render_wp_template;
  UI.ensure_dom_from_wp_template = Templates.ensure_dom_from_wp_template;
  UI.ensure_dom_ref_from_wp_template = Templates.ensure_dom_ref_from_wp_template;

  // -------------------------------------------------------------------------
  // UI.Modals (admin helper)
  // - Optional dependency: jQuery.fn.wpbc_my_modal
  // - Safe fallback: toggles display style
  // -------------------------------------------------------------------------

  const Modals = UI.Modals = UI.Modals || {};
  const fallback_focus_targets = new WeakMap();

  // Reuse the same escape helper everywhere.
  Modals.css_escape = Modals.css_escape || Templates.css_escape || css_escape;

  /**
   * Show a Form Builder dialog, using the WPBC modal when available.
   * @param {HTMLElement|string} modal_el_or_id Dialog or its ID.
   * @param {HTMLElement} [focus_return_target] Control to focus when the dialog closes.
   * @returns {void}
   */
  Modals.show = Modals.show || function (modal_el_or_id, focus_return_target) {
    const modal_id = typeof modal_el_or_id === 'string' ? String(modal_el_or_id || '') : String(modal_el_or_id && modal_el_or_id.id ? modal_el_or_id.id : '');
    const modal_el = typeof modal_el_or_id === 'string' ? d.getElementById(modal_id) : modal_el_or_id;
    if (!modal_el) return;
    try {
      if (w.jQuery && w.jQuery.fn && w.jQuery.fn.wpbc_my_modal) {
        const $m = modal_id ? w.jQuery('#' + Modals.css_escape(modal_id)) : w.jQuery(modal_el);
        if ($m && $m.wpbc_my_modal) {
          $m.wpbc_my_modal('show', focus_return_target);
          return;
        }
      }
    } catch (_e) {}
    fallback_focus_targets.set(modal_el, focus_return_target);
    modal_el.removeAttribute('aria-hidden');
    modal_el.style.display = 'block';
  };
  Modals.hide = Modals.hide || function (modal_el_or_id) {
    const modal_id = typeof modal_el_or_id === 'string' ? String(modal_el_or_id || '') : String(modal_el_or_id && modal_el_or_id.id ? modal_el_or_id.id : '');
    const modal_el = typeof modal_el_or_id === 'string' ? d.getElementById(modal_id) : modal_el_or_id;
    if (!modal_el) return;
    try {
      if (!fallback_focus_targets.has(modal_el) && w.jQuery && w.jQuery.fn && w.jQuery.fn.wpbc_my_modal) {
        const $m = modal_id ? w.jQuery('#' + Modals.css_escape(modal_id)) : w.jQuery(modal_el);
        if ($m && $m.wpbc_my_modal) {
          $m.wpbc_my_modal('hide');
          return;
        }
      }
    } catch (_e) {}
    modal_el.style.display = 'none';
    modal_el.setAttribute('aria-hidden', 'true');
    const focus_return_target = fallback_focus_targets.get(modal_el);
    fallback_focus_targets.delete(modal_el);
    if (focus_return_target?.isConnected && focus_return_target.getClientRects().length && !focus_return_target.matches(':disabled')) {
      focus_return_target.focus();
    }
  };
})(window, document);
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5jbHVkZXMvcGFnZS1mb3JtLWJ1aWxkZXIvYWRtaW4tcGFnZS10cGwvX291dC9iZmItdGVtcGxhdGVzLmpzIiwibmFtZXMiOlsidyIsImQiLCJDb3JlIiwiV1BCQ19CRkJfQ29yZSIsIlVJIiwiVGVtcGxhdGVzIiwiY3NzX2VzY2FwZSIsInMiLCJTdHJpbmciLCJDU1MiLCJlc2NhcGUiLCJyZXBsYWNlIiwiZ2V0X3dwX3RlbXBsYXRlX2ZuIiwidGVtcGxhdGVfaWQiLCJ3cCIsInRlbXBsYXRlIiwiZm4iLCJfZSIsInJlbmRlcl93cF90ZW1wbGF0ZSIsImRhdGEiLCJub3JtYWxpemVfZG9tX2FyZ3MiLCJkb21faWRfb3JfZGF0YSIsIkFycmF5IiwiaXNBcnJheSIsImRvbV9pZCIsInRwbF9kYXRhIiwiZGV0ZWN0X2ZpcnN0X2lkIiwicm9vdCIsImRpcmVjdCIsImlkIiwiZ2V0QXR0cmlidXRlIiwiZmlyc3Rfd2l0aF9pZCIsInF1ZXJ5U2VsZWN0b3IiLCJlbnN1cmVfZWxlbWVudF9pZCIsImVsIiwicHJlZmVycmVkX2lkIiwiZmFsbGJhY2tfaWQiLCJiYXNlIiwiY2FuZGlkYXRlIiwiaSIsImdldEVsZW1lbnRCeUlkIiwiZW5zdXJlX2RvbV9mcm9tX3dwX3RlbXBsYXRlIiwiYXJncyIsImV4aXN0aW5nIiwiaHRtbCIsIndyYXAiLCJjcmVhdGVFbGVtZW50IiwiaW5uZXJIVE1MIiwidHJpbSIsImZpcnN0RWxlbWVudENoaWxkIiwiZGV0ZWN0ZWRfaWQiLCJleGlzdGluZ19ieV9kZXRlY3RlZCIsImJvZHkiLCJkb2N1bWVudEVsZW1lbnQiLCJhcHBlbmRDaGlsZCIsInJldCIsImluc2lkZSIsImFwcGx5X3Bvc3RfcmVuZGVyIiwiZW5zdXJlX2RvbV9yZWZfZnJvbV93cF90ZW1wbGF0ZSIsIk1vZGFscyIsImZhbGxiYWNrX2ZvY3VzX3RhcmdldHMiLCJXZWFrTWFwIiwic2hvdyIsIm1vZGFsX2VsX29yX2lkIiwiZm9jdXNfcmV0dXJuX3RhcmdldCIsIm1vZGFsX2lkIiwibW9kYWxfZWwiLCJqUXVlcnkiLCJ3cGJjX215X21vZGFsIiwiJG0iLCJzZXQiLCJyZW1vdmVBdHRyaWJ1dGUiLCJzdHlsZSIsImRpc3BsYXkiLCJoaWRlIiwiaGFzIiwic2V0QXR0cmlidXRlIiwiZ2V0IiwiZGVsZXRlIiwiaXNDb25uZWN0ZWQiLCJnZXRDbGllbnRSZWN0cyIsImxlbmd0aCIsIm1hdGNoZXMiLCJmb2N1cyIsIndpbmRvdyIsImRvY3VtZW50Il0sInNvdXJjZXMiOlsiaW5jbHVkZXMvcGFnZS1mb3JtLWJ1aWxkZXIvYWRtaW4tcGFnZS10cGwvX3NyYy9iZmItdGVtcGxhdGVzLmpzIl0sInNvdXJjZXNDb250ZW50IjpbIi8qKlxyXG4gKiBCb29raW5nIENhbGVuZGFyIOKAlCBXUCB0ZW1wbGF0ZSBoZWxwZXJzIChCRkIgQWRtaW4pXHJcbiAqXHJcbiAqIFByb3ZpZGVzIGEgdGlueSB3cmFwcGVyIGFyb3VuZCB3cC50ZW1wbGF0ZSgpIGFuZCBhIHNhZmUgXCJlbnN1cmUgaW4gRE9NXCIgaGVscGVyXHJcbiAqIGZvciB0ZW1wbGF0ZXMgdGhhdCBwcm9kdWNlIG1vZGFsIG1hcmt1cCBvciBvdGhlciBhZG1pbiBVSS5cclxuICpcclxuICogRXhwb3NlcyB1bmRlcjpcclxuICogICBXUEJDX0JGQl9Db3JlLlVJLlRlbXBsYXRlczpcclxuICogICAgIC0gcmVuZGVyX3dwX3RlbXBsYXRlKCB0ZW1wbGF0ZV9pZCwgZGF0YSApXHJcbiAqICAgICAtIGVuc3VyZV9kb21fZnJvbV93cF90ZW1wbGF0ZSggdGVtcGxhdGVfaWQsIGRvbV9pZD8sIGRhdGE/IClcclxuICogICAgIC0gZW5zdXJlX2RvbV9yZWZfZnJvbV93cF90ZW1wbGF0ZSggdGVtcGxhdGVfaWQsIGRvbV9pZD8sIGRhdGE/IClcclxuICpcclxuICogQmFjay1jb21wYXQgYWxpYXNlcyAob3B0aW9uYWwpOlxyXG4gKiAgICAgLSByZW5kZXIoKVxyXG4gKiAgICAgLSBlbnN1cmVfZG9tKClcclxuICogICAgIC0gZW5zdXJlX2RvbV9yZWYoKVxyXG4gKiBAZmlsZSAuLi9pbmNsdWRlcy9wYWdlLWZvcm0tYnVpbGRlci9hZG1pbi1wYWdlLXRwbC9fb3V0L2JmYi10ZW1wbGF0ZXMuanNcclxuICovXHJcbihmdW5jdGlvbiAodywgZCkge1xyXG5cdCd1c2Ugc3RyaWN0JztcclxuXHJcblx0Y29uc3QgQ29yZSA9ICh3LldQQkNfQkZCX0NvcmUgPSB3LldQQkNfQkZCX0NvcmUgfHwge30pO1xyXG5cdGNvbnN0IFVJICAgPSAoQ29yZS5VSSA9IENvcmUuVUkgfHwge30pO1xyXG5cclxuXHQvKipcclxuXHQgKiBOYW1lc3BhY2UgZm9yIHRlbXBsYXRlIGhlbHBlcnMuXHJcblx0ICovXHJcblx0Y29uc3QgVGVtcGxhdGVzID0gKFVJLlRlbXBsYXRlcyA9IFVJLlRlbXBsYXRlcyB8fCB7fSk7XHJcblxyXG5cdC8qKlxyXG5cdCAqIEVzY2FwZSBhbiBpZCBmb3IgcXVlcnlTZWxlY3RvciB1c2FnZS5cclxuXHQgKlxyXG5cdCAqIEBwYXJhbSB7c3RyaW5nfSBzXHJcblx0ICogQHJldHVybnMge3N0cmluZ31cclxuXHQgKi9cclxuXHRmdW5jdGlvbiBjc3NfZXNjYXBlKHMpIHtcclxuXHRcdHMgPSBTdHJpbmcoIHMgfHwgJycgKTtcclxuXHRcdGlmICggdy5DU1MgJiYgdHlwZW9mIHcuQ1NTLmVzY2FwZSA9PT0gJ2Z1bmN0aW9uJyApIHtcclxuXHRcdFx0cmV0dXJuIHcuQ1NTLmVzY2FwZSggcyApO1xyXG5cdFx0fVxyXG5cdFx0cmV0dXJuIHMucmVwbGFjZSggLyhbXlxcdy1dKS9nLCAnXFxcXCQxJyApO1xyXG5cdH1cclxuXHJcblx0LyoqXHJcblx0ICogVHJ5IHRvIG9idGFpbiB3cC50ZW1wbGF0ZSByZW5kZXIgZnVuY3Rpb24uXHJcblx0ICpcclxuXHQgKiBAcGFyYW0ge3N0cmluZ30gdGVtcGxhdGVfaWRcclxuXHQgKiBAcmV0dXJucyB7RnVuY3Rpb258bnVsbH1cclxuXHQgKi9cclxuXHRmdW5jdGlvbiBnZXRfd3BfdGVtcGxhdGVfZm4odGVtcGxhdGVfaWQpIHtcclxuXHRcdHRyeSB7XHJcblx0XHRcdGlmICggISB3LndwIHx8IHR5cGVvZiB3LndwLnRlbXBsYXRlICE9PSAnZnVuY3Rpb24nICkge1xyXG5cdFx0XHRcdHJldHVybiBudWxsO1xyXG5cdFx0XHR9XHJcblx0XHRcdGNvbnN0IGZuID0gdy53cC50ZW1wbGF0ZSggU3RyaW5nKCB0ZW1wbGF0ZV9pZCB8fCAnJyApICk7XHJcblx0XHRcdHJldHVybiAodHlwZW9mIGZuID09PSAnZnVuY3Rpb24nKSA/IGZuIDogbnVsbDtcclxuXHRcdH0gY2F0Y2ggKCBfZSApIHtcclxuXHRcdFx0cmV0dXJuIG51bGw7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHQvKipcclxuXHQgKiBSZW5kZXIgd3AudGVtcGxhdGUoKSBzYWZlbHkuXHJcblx0ICpcclxuXHQgKiBOb3RlOiB0ZW1wbGF0ZV9pZCBpcyB0aGUgaWQgV0lUSE9VVCB0aGUgXCJ0bXBsLVwiIHByZWZpeC5cclxuXHQgKlxyXG5cdCAqIEBwYXJhbSB7c3RyaW5nfSB0ZW1wbGF0ZV9pZFxyXG5cdCAqIEBwYXJhbSB7T2JqZWN0fSBbZGF0YV1cclxuXHQgKiBAcmV0dXJucyB7c3RyaW5nfSBIVE1MIHN0cmluZyBvciBlbXB0eSBzdHJpbmcgb24gZmFpbHVyZVxyXG5cdCAqL1xyXG5cdGZ1bmN0aW9uIHJlbmRlcl93cF90ZW1wbGF0ZSh0ZW1wbGF0ZV9pZCwgZGF0YSkge1xyXG5cdFx0Y29uc3QgZm4gPSBnZXRfd3BfdGVtcGxhdGVfZm4oIHRlbXBsYXRlX2lkICk7XHJcblx0XHRpZiAoICEgZm4gKSB7XHJcblx0XHRcdHJldHVybiAnJztcclxuXHRcdH1cclxuXHRcdHRyeSB7XHJcblx0XHRcdHJldHVybiBTdHJpbmcoIGZuKCBkYXRhIHx8IHt9ICkgKTtcclxuXHRcdH0gY2F0Y2ggKCBfZSApIHtcclxuXHRcdFx0cmV0dXJuICcnO1xyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0LyoqXHJcblx0ICogUGFyc2UgYXJndW1lbnRzIGZvciBlbnN1cmVfZG9tX2Zyb21fd3BfdGVtcGxhdGUoKSBzdXBwb3J0aW5nIGJvdGggc2lnbmF0dXJlczpcclxuXHQgKiAgIC0gKHRlbXBsYXRlX2lkLCBkb21faWQsIGRhdGEpXHJcblx0ICogICAtICh0ZW1wbGF0ZV9pZCwgZGF0YSkgICAgICAgICAgLy8gZG9tX2lkIG9taXR0ZWRcclxuXHQgKlxyXG5cdCAqIEBwYXJhbSB7c3RyaW5nfE9iamVjdH0gZG9tX2lkX29yX2RhdGFcclxuXHQgKiBAcGFyYW0ge09iamVjdH0gZGF0YVxyXG5cdCAqIEByZXR1cm5zIHt7ZG9tX2lkOnN0cmluZywgdHBsX2RhdGE6T2JqZWN0fX1cclxuXHQgKi9cclxuXHRmdW5jdGlvbiBub3JtYWxpemVfZG9tX2FyZ3MoZG9tX2lkX29yX2RhdGEsIGRhdGEpIHtcclxuXHRcdC8vIElmIDJuZCBhcmcgaXMgcGxhaW4gb2JqZWN0ID0+IHRyZWF0IGFzIGRhdGEsIG5vIGV4cGxpY2l0IGRvbV9pZC5cclxuXHRcdGlmICggZG9tX2lkX29yX2RhdGEgJiYgdHlwZW9mIGRvbV9pZF9vcl9kYXRhID09PSAnb2JqZWN0JyAmJiAhIEFycmF5LmlzQXJyYXkoIGRvbV9pZF9vcl9kYXRhICkgKSB7XHJcblx0XHRcdHJldHVybiB7IGRvbV9pZDogJycsIHRwbF9kYXRhOiBkb21faWRfb3JfZGF0YSB8fCB7fSB9O1xyXG5cdFx0fVxyXG5cdFx0cmV0dXJuIHsgZG9tX2lkOiBTdHJpbmcoIGRvbV9pZF9vcl9kYXRhIHx8ICcnICksIHRwbF9kYXRhOiBkYXRhIHx8IHt9IH07XHJcblx0fVxyXG5cclxuXHQvKipcclxuXHQgKiBGaW5kIGFuIGlkIG9uIHRoZSByb290IGVsZW1lbnQgb3IgaW5zaWRlIGl0cyBzdWJ0cmVlLlxyXG5cdCAqIFVzZWQgdG8gYXZvaWQgaW5zZXJ0aW5nIGR1cGxpY2F0ZXMgd2hlbiB0ZW1wbGF0ZSBIVE1MIGFscmVhZHkgaGFzIGFuIGlkLlxyXG5cdCAqXHJcblx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gcm9vdFxyXG5cdCAqIEByZXR1cm5zIHtzdHJpbmd9XHJcblx0ICovXHJcblx0ZnVuY3Rpb24gZGV0ZWN0X2ZpcnN0X2lkKHJvb3QpIHtcclxuXHRcdHRyeSB7XHJcblx0XHRcdGNvbnN0IGRpcmVjdCA9IFN0cmluZyggcm9vdC5pZCB8fCByb290LmdldEF0dHJpYnV0ZSggJ2lkJyApIHx8ICcnICk7XHJcblx0XHRcdGlmICggZGlyZWN0ICkge1xyXG5cdFx0XHRcdHJldHVybiBkaXJlY3Q7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGNvbnN0IGZpcnN0X3dpdGhfaWQgPSByb290LnF1ZXJ5U2VsZWN0b3IgPyByb290LnF1ZXJ5U2VsZWN0b3IoICdbaWRdJyApIDogbnVsbDtcclxuXHRcdFx0cmV0dXJuIGZpcnN0X3dpdGhfaWQgPyBTdHJpbmcoIGZpcnN0X3dpdGhfaWQuaWQgfHwgJycgKSA6ICcnO1xyXG5cdFx0fSBjYXRjaCAoIF9lICkge1xyXG5cdFx0XHRyZXR1cm4gJyc7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHQvKipcclxuXHQgKiBFbnN1cmUgdGhlIHJldHVybmVkIG5vZGUgaGFzIGEgc3RhYmxlIGlkIChvbmx5IGlmIGl0IGRvZXNuJ3QgaGF2ZSBvbmUpLlxyXG5cdCAqXHJcblx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gZWxcclxuXHQgKiBAcGFyYW0ge3N0cmluZ30gcHJlZmVycmVkX2lkXHJcblx0ICogQHBhcmFtIHtzdHJpbmd9IGZhbGxiYWNrX2lkXHJcblx0ICogQHJldHVybnMge3ZvaWR9XHJcblx0ICovXHJcblx0ZnVuY3Rpb24gZW5zdXJlX2VsZW1lbnRfaWQoZWwsIHByZWZlcnJlZF9pZCwgZmFsbGJhY2tfaWQpIHtcclxuXHRcdGlmICggISBlbCB8fCBlbC5pZCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGNvbnN0IGJhc2UgPSBTdHJpbmcoIHByZWZlcnJlZF9pZCB8fCBmYWxsYmFja19pZCB8fCAnJyApO1xyXG5cdFx0aWYgKCAhIGJhc2UgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRsZXQgY2FuZGlkYXRlID0gYmFzZTtcclxuXHRcdGxldCBpICAgICAgICAgPSAyO1xyXG5cclxuXHRcdHdoaWxlICggZC5nZXRFbGVtZW50QnlJZCggY2FuZGlkYXRlICkgJiYgZC5nZXRFbGVtZW50QnlJZCggY2FuZGlkYXRlICkgIT09IGVsICkge1xyXG5cdFx0XHRjYW5kaWRhdGUgPSBiYXNlICsgJy0nICsgKGkrKyk7XHJcblx0XHR9XHJcblxyXG5cdFx0dHJ5IHtcclxuXHRcdFx0ZWwuaWQgPSBjYW5kaWRhdGU7XHJcblx0XHR9IGNhdGNoICggX2UgKSB7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHQvKipcclxuXHQgKiBFbnN1cmUgYSByZW5kZXJlZCB0ZW1wbGF0ZSBlbGVtZW50IGV4aXN0cyBpbiBET00gKGxhenkgaW5zZXJ0KS5cclxuXHQgKlxyXG5cdCAqIEJlaGF2aW9yOlxyXG5cdCAqIC0gSWYgZG9tX2lkIGlzIHByb3ZpZGVkIGFuZCBleGlzdHMgPT4gcmV0dXJucyB0aGF0IGV4aXN0aW5nIG5vZGUuXHJcblx0ICogLSBPdGhlcndpc2UgcmVuZGVycyB0aGUgdGVtcGxhdGUgYW5kIGluc2VydHMgaXRzIGZpcnN0IHJvb3Qgbm9kZSBpbnRvIERPTS5cclxuXHQgKiAtIElmIHRoZSByZW5kZXJlZCByb290IChvciBpdHMgc3VidHJlZSkgYWxyZWFkeSBoYXMgYW4gaWQgdGhhdCBleGlzdHMgaW4gRE9NLFxyXG5cdCAqICAgcmV0dXJuIHRoZSBleGlzdGluZyBlbGVtZW50IGluc3RlYWQgb2YgaW5zZXJ0aW5nIGEgZHVwbGljYXRlLlxyXG5cdCAqIC0gUmV0dXJucyB0aGUgcmVxdWVzdGVkIGRvbV9pZCBlbGVtZW50IGlmIHBvc3NpYmxlLCBlbHNlIHRoZSBpbnNlcnRlZCByb290LlxyXG5cdCAqXHJcblx0ICogQHBhcmFtIHtzdHJpbmd9IHRlbXBsYXRlX2lkXHJcblx0ICogQHBhcmFtIHtzdHJpbmd8T2JqZWN0fSBbZG9tX2lkX29yX2RhdGFdXHJcblx0ICogQHBhcmFtIHtPYmplY3R9IFtkYXRhXVxyXG5cdCAqIEByZXR1cm5zIHtIVE1MRWxlbWVudHxudWxsfVxyXG5cdCAqL1xyXG5cdGZ1bmN0aW9uIGVuc3VyZV9kb21fZnJvbV93cF90ZW1wbGF0ZSh0ZW1wbGF0ZV9pZCwgZG9tX2lkX29yX2RhdGEsIGRhdGEpIHtcclxuXHRcdGNvbnN0IGFyZ3MgICAgID0gbm9ybWFsaXplX2RvbV9hcmdzKCBkb21faWRfb3JfZGF0YSwgZGF0YSApO1xyXG5cdFx0Y29uc3QgZG9tX2lkICAgPSBhcmdzLmRvbV9pZDtcclxuXHRcdGNvbnN0IHRwbF9kYXRhID0gYXJncy50cGxfZGF0YTtcclxuXHJcblx0XHQvLyAxKSBJZiBjYWxsZXIgYXNrZWQgZm9yIGEgc3BlY2lmaWMgZG9tX2lkIGFuZCBpdCdzIGFscmVhZHkgaW4gRE9NLCByZXR1cm4gaXQuXHJcblx0XHRpZiAoIGRvbV9pZCApIHtcclxuXHRcdFx0Y29uc3QgZXhpc3RpbmcgPSBkLmdldEVsZW1lbnRCeUlkKCBkb21faWQgKTtcclxuXHRcdFx0aWYgKCBleGlzdGluZyApIHtcclxuXHRcdFx0XHRyZXR1cm4gZXhpc3Rpbmc7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHJcblx0XHQvLyAyKSBSZW5kZXIgdGVtcGxhdGUgSFRNTC5cclxuXHRcdGNvbnN0IGh0bWwgPSByZW5kZXJfd3BfdGVtcGxhdGUoIHRlbXBsYXRlX2lkLCB0cGxfZGF0YSApO1xyXG5cdFx0aWYgKCAhIGh0bWwgKSB7XHJcblx0XHRcdHJldHVybiBudWxsO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8vIDMpIENvbnZlcnQgSFRNTCAtPiBlbGVtZW50IChmaXJzdCByb290IG5vZGUpLlxyXG5cdFx0Y29uc3Qgd3JhcCAgICAgPSBkLmNyZWF0ZUVsZW1lbnQoICdkaXYnICk7XHJcblx0XHR3cmFwLmlubmVySFRNTCA9IFN0cmluZyggaHRtbCApLnRyaW0oKTtcclxuXHJcblx0XHRjb25zdCByb290ID0gd3JhcC5maXJzdEVsZW1lbnRDaGlsZDtcclxuXHRcdGlmICggISByb290ICkge1xyXG5cdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdH1cclxuXHJcblx0XHQvLyA0KSBBdm9pZCBkdXBsaWNhdGUgSURzOlxyXG5cdFx0Ly8gICAgSWYgdGVtcGxhdGUgY29udGFpbnMgYW4gaWQgKHJvb3Qgb3Igc3VidHJlZSkgYW5kIHRoYXQgaWQgYWxyZWFkeSBleGlzdHMgaW4gRE9NLFxyXG5cdFx0Ly8gICAgcmV0dXJuIHRoZSBleGlzdGluZyBlbGVtZW50IGluc3RlYWQgb2YgaW5zZXJ0aW5nIGEgZHVwbGljYXRlLlxyXG5cdFx0Y29uc3QgZGV0ZWN0ZWRfaWQgPSBkZXRlY3RfZmlyc3RfaWQoIHJvb3QgKTtcclxuXHRcdGlmICggIWRvbV9pZCAmJiBkZXRlY3RlZF9pZCApIHtcclxuXHRcdFx0Y29uc3QgZXhpc3RpbmdfYnlfZGV0ZWN0ZWQgPSBkLmdldEVsZW1lbnRCeUlkKCBkZXRlY3RlZF9pZCApO1xyXG5cdFx0XHRpZiAoIGV4aXN0aW5nX2J5X2RldGVjdGVkICkgcmV0dXJuIGV4aXN0aW5nX2J5X2RldGVjdGVkO1xyXG5cdFx0fVxyXG5cclxuXHRcdC8vIDUpIEluc2VydCBpbnRvIERPTS5cclxuXHRcdChkLmJvZHkgfHwgZC5kb2N1bWVudEVsZW1lbnQpLmFwcGVuZENoaWxkKCByb290ICk7XHJcblxyXG5cdFx0Ly8gNikgUmV0dXJuIHJlcXVlc3RlZCB0YXJnZXQ6XHJcblx0XHQvLyAgICAtIElmIGRvbV9pZCBwcm92aWRlZDogdHJ5IGdldEVsZW1lbnRCeUlkKGRvbV9pZCksIGVsc2UgdHJ5IHF1ZXJ5U2VsZWN0b3IgaW5zaWRlIHJvb3QsIGVsc2Ugcm9vdC5cclxuXHRcdGxldCByZXQgPSByb290O1xyXG5cclxuXHRcdGlmICggZG9tX2lkICkge1xyXG5cdFx0XHRyZXQgPSBkLmdldEVsZW1lbnRCeUlkKCBkb21faWQgKSB8fCByb290O1xyXG5cdFx0XHRpZiAoIHJldCA9PT0gcm9vdCApIHtcclxuXHRcdFx0XHR0cnkge1xyXG5cdFx0XHRcdFx0Y29uc3QgaW5zaWRlID0gcm9vdC5xdWVyeVNlbGVjdG9yKCAnIycgKyBjc3NfZXNjYXBlKCBkb21faWQgKSApO1xyXG5cdFx0XHRcdFx0aWYgKCBpbnNpZGUgKSByZXQgPSBpbnNpZGU7XHJcblx0XHRcdFx0fSBjYXRjaCAoIF9lICkge1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cclxuXHRcdC8vIDcpIE1ha2Ugc3VyZSByZXR1cm5lZCBub2RlIGhhcyBhbiBpZCAodXNlZnVsIGZvciBtb2RhbCBzaG93L2hpZGUpLlxyXG5cdFx0ZW5zdXJlX2VsZW1lbnRfaWQoIHJldCwgZG9tX2lkLCBkZXRlY3RlZF9pZCB8fCAoJ3dwYmNfdHBsXycgKyBTdHJpbmcoIHRlbXBsYXRlX2lkIHx8ICd0cGwnICkpICk7XHJcblxyXG5cdFx0Ly8gOCkgUG9zdC1yZW5kZXIgbm9ybWFsaXplcnMgKHNhZmUgbm8tb3AgaWYgbm90IGRlZmluZWQgeWV0KS5cclxuXHRcdHRyeSB7XHJcblx0XHRcdGlmICggVUkuYXBwbHlfcG9zdF9yZW5kZXIgKSB7XHJcblx0XHRcdFx0VUkuYXBwbHlfcG9zdF9yZW5kZXIoIHJldCApO1xyXG5cdFx0XHR9XHJcblx0XHR9IGNhdGNoICggX2UgKSB7XHJcblx0XHR9XHJcblxyXG5cdFx0cmV0dXJuIHJldDtcclxuXHR9XHJcblxyXG5cdC8qKlxyXG5cdCAqIFNhbWUgYXMgZW5zdXJlX2RvbV9mcm9tX3dwX3RlbXBsYXRlKCksIGJ1dCByZXR1cm5zIGJvdGggZWxlbWVudCBhbmQgcmVzb2x2ZWQgaWQuXHJcblx0ICpcclxuXHQgKiBAcGFyYW0ge3N0cmluZ30gdGVtcGxhdGVfaWRcclxuXHQgKiBAcGFyYW0ge3N0cmluZ3xPYmplY3R9IFtkb21faWRfb3JfZGF0YV1cclxuXHQgKiBAcGFyYW0ge09iamVjdH0gW2RhdGFdXHJcblx0ICogQHJldHVybnMge3tpZDpzdHJpbmcsIGVsOkhUTUxFbGVtZW50fXxudWxsfVxyXG5cdCAqL1xyXG5cdGZ1bmN0aW9uIGVuc3VyZV9kb21fcmVmX2Zyb21fd3BfdGVtcGxhdGUodGVtcGxhdGVfaWQsIGRvbV9pZF9vcl9kYXRhLCBkYXRhKSB7XHJcblx0XHRjb25zdCBlbCA9IGVuc3VyZV9kb21fZnJvbV93cF90ZW1wbGF0ZSggdGVtcGxhdGVfaWQsIGRvbV9pZF9vcl9kYXRhLCBkYXRhICk7XHJcblx0XHRpZiAoICFlbCApIHJldHVybiBudWxsO1xyXG5cdFx0cmV0dXJuIHsgaWQ6IFN0cmluZyggZWwuaWQgfHwgJycgKSwgZWwgfTtcclxuXHR9XHJcblxyXG5cdC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuXHQvLyBQdWJsaWMgQVBJIChjbGVhciBuYW1lcylcclxuXHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXHJcblxyXG5cdFRlbXBsYXRlcy5yZW5kZXJfd3BfdGVtcGxhdGUgICAgICAgICAgICAgID0gcmVuZGVyX3dwX3RlbXBsYXRlO1xyXG5cdFRlbXBsYXRlcy5lbnN1cmVfZG9tX2Zyb21fd3BfdGVtcGxhdGUgICAgID0gZW5zdXJlX2RvbV9mcm9tX3dwX3RlbXBsYXRlO1xyXG5cdFRlbXBsYXRlcy5lbnN1cmVfZG9tX3JlZl9mcm9tX3dwX3RlbXBsYXRlID0gZW5zdXJlX2RvbV9yZWZfZnJvbV93cF90ZW1wbGF0ZTtcclxuXHJcblx0Ly8gS2VlcCBlc2NhcGUgYXZhaWxhYmxlICh1c2VmdWwgZm9yIGNhbGxlcnMgdGhhdCBuZWVkIHNlbGVjdG9yLXNhZmUgaWRzKS5cclxuXHRUZW1wbGF0ZXMuY3NzX2VzY2FwZSA9IGNzc19lc2NhcGU7XHJcblxyXG5cdC8vIEFsc28ga2VlcCB5b3VyIGV4aXN0aW5nIFVJLiogYWxpYXNlcyBpZiBvdGhlciBmaWxlcyBhbHJlYWR5IGNhbGwgdGhlc2U6LlxyXG5cdFVJLnJlbmRlcl93cF90ZW1wbGF0ZSAgICAgICAgICAgICAgPSBUZW1wbGF0ZXMucmVuZGVyX3dwX3RlbXBsYXRlO1xyXG5cdFVJLmVuc3VyZV9kb21fZnJvbV93cF90ZW1wbGF0ZSAgICAgPSBUZW1wbGF0ZXMuZW5zdXJlX2RvbV9mcm9tX3dwX3RlbXBsYXRlO1xyXG5cdFVJLmVuc3VyZV9kb21fcmVmX2Zyb21fd3BfdGVtcGxhdGUgPSBUZW1wbGF0ZXMuZW5zdXJlX2RvbV9yZWZfZnJvbV93cF90ZW1wbGF0ZTtcclxuXHJcblxyXG5cdC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuXHQvLyBVSS5Nb2RhbHMgKGFkbWluIGhlbHBlcilcclxuXHQvLyAtIE9wdGlvbmFsIGRlcGVuZGVuY3k6IGpRdWVyeS5mbi53cGJjX215X21vZGFsXHJcblx0Ly8gLSBTYWZlIGZhbGxiYWNrOiB0b2dnbGVzIGRpc3BsYXkgc3R5bGVcclxuXHQvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXHJcblxyXG5cdGNvbnN0IE1vZGFscyA9IChVSS5Nb2RhbHMgPSBVSS5Nb2RhbHMgfHwge30pO1xyXG5cdGNvbnN0IGZhbGxiYWNrX2ZvY3VzX3RhcmdldHMgPSBuZXcgV2Vha01hcCgpO1xyXG5cclxuXHQvLyBSZXVzZSB0aGUgc2FtZSBlc2NhcGUgaGVscGVyIGV2ZXJ5d2hlcmUuXHJcblx0TW9kYWxzLmNzc19lc2NhcGUgPSBNb2RhbHMuY3NzX2VzY2FwZSB8fCBUZW1wbGF0ZXMuY3NzX2VzY2FwZSB8fCBjc3NfZXNjYXBlO1xyXG5cclxuXHQvKipcclxuXHQgKiBTaG93IGEgRm9ybSBCdWlsZGVyIGRpYWxvZywgdXNpbmcgdGhlIFdQQkMgbW9kYWwgd2hlbiBhdmFpbGFibGUuXHJcblx0ICogQHBhcmFtIHtIVE1MRWxlbWVudHxzdHJpbmd9IG1vZGFsX2VsX29yX2lkIERpYWxvZyBvciBpdHMgSUQuXHJcblx0ICogQHBhcmFtIHtIVE1MRWxlbWVudH0gW2ZvY3VzX3JldHVybl90YXJnZXRdIENvbnRyb2wgdG8gZm9jdXMgd2hlbiB0aGUgZGlhbG9nIGNsb3Nlcy5cclxuXHQgKiBAcmV0dXJucyB7dm9pZH1cclxuXHQgKi9cclxuXHRNb2RhbHMuc2hvdyA9IE1vZGFscy5zaG93IHx8IGZ1bmN0aW9uIChtb2RhbF9lbF9vcl9pZCwgZm9jdXNfcmV0dXJuX3RhcmdldCkge1xyXG5cclxuXHRcdGNvbnN0IG1vZGFsX2lkID0gKHR5cGVvZiBtb2RhbF9lbF9vcl9pZCA9PT0gJ3N0cmluZycpXHJcblx0XHRcdD8gU3RyaW5nKCBtb2RhbF9lbF9vcl9pZCB8fCAnJyApXHJcblx0XHRcdDogU3RyaW5nKCAobW9kYWxfZWxfb3JfaWQgJiYgbW9kYWxfZWxfb3JfaWQuaWQpID8gbW9kYWxfZWxfb3JfaWQuaWQgOiAnJyApO1xyXG5cclxuXHRcdGNvbnN0IG1vZGFsX2VsID0gKHR5cGVvZiBtb2RhbF9lbF9vcl9pZCA9PT0gJ3N0cmluZycpXHJcblx0XHRcdD8gZC5nZXRFbGVtZW50QnlJZCggbW9kYWxfaWQgKVxyXG5cdFx0XHQ6IG1vZGFsX2VsX29yX2lkO1xyXG5cclxuXHRcdGlmICggIW1vZGFsX2VsICkgcmV0dXJuO1xyXG5cclxuXHRcdHRyeSB7XHJcblx0XHRcdGlmICggdy5qUXVlcnkgJiYgdy5qUXVlcnkuZm4gJiYgdy5qUXVlcnkuZm4ud3BiY19teV9tb2RhbCApIHtcclxuXHJcblx0XHRcdFx0Y29uc3QgJG0gPSBtb2RhbF9pZFxyXG5cdFx0XHRcdFx0PyB3LmpRdWVyeSggJyMnICsgTW9kYWxzLmNzc19lc2NhcGUoIG1vZGFsX2lkICkgKVxyXG5cdFx0XHRcdFx0OiB3LmpRdWVyeSggbW9kYWxfZWwgKTtcclxuXHJcblx0XHRcdFx0aWYgKCAkbSAmJiAkbS53cGJjX215X21vZGFsICkge1xyXG5cdFx0XHRcdFx0JG0ud3BiY19teV9tb2RhbCggJ3Nob3cnLCBmb2N1c19yZXR1cm5fdGFyZ2V0ICk7XHJcblx0XHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9XHJcblx0XHR9IGNhdGNoICggX2UgKSB7XHJcblx0XHR9XHJcblxyXG5cdFx0ZmFsbGJhY2tfZm9jdXNfdGFyZ2V0cy5zZXQoIG1vZGFsX2VsLCBmb2N1c19yZXR1cm5fdGFyZ2V0ICk7XHJcblx0XHRtb2RhbF9lbC5yZW1vdmVBdHRyaWJ1dGUoICdhcmlhLWhpZGRlbicgKTtcclxuXHRcdG1vZGFsX2VsLnN0eWxlLmRpc3BsYXkgPSAnYmxvY2snO1xyXG5cdH07XHJcblxyXG5cdE1vZGFscy5oaWRlID0gTW9kYWxzLmhpZGUgfHwgZnVuY3Rpb24gKG1vZGFsX2VsX29yX2lkKSB7XHJcblxyXG5cdFx0Y29uc3QgbW9kYWxfaWQgPSAodHlwZW9mIG1vZGFsX2VsX29yX2lkID09PSAnc3RyaW5nJylcclxuXHRcdFx0PyBTdHJpbmcoIG1vZGFsX2VsX29yX2lkIHx8ICcnIClcclxuXHRcdFx0OiBTdHJpbmcoIChtb2RhbF9lbF9vcl9pZCAmJiBtb2RhbF9lbF9vcl9pZC5pZCkgPyBtb2RhbF9lbF9vcl9pZC5pZCA6ICcnICk7XHJcblxyXG5cdFx0Y29uc3QgbW9kYWxfZWwgPSAodHlwZW9mIG1vZGFsX2VsX29yX2lkID09PSAnc3RyaW5nJylcclxuXHRcdFx0PyBkLmdldEVsZW1lbnRCeUlkKCBtb2RhbF9pZCApXHJcblx0XHRcdDogbW9kYWxfZWxfb3JfaWQ7XHJcblxyXG5cdFx0aWYgKCAhbW9kYWxfZWwgKSByZXR1cm47XHJcblxyXG5cdFx0dHJ5IHtcclxuXHRcdFx0aWYgKCAhIGZhbGxiYWNrX2ZvY3VzX3RhcmdldHMuaGFzKCBtb2RhbF9lbCApICYmIHcualF1ZXJ5ICYmIHcualF1ZXJ5LmZuICYmIHcualF1ZXJ5LmZuLndwYmNfbXlfbW9kYWwgKSB7XHJcblxyXG5cdFx0XHRcdGNvbnN0ICRtID0gbW9kYWxfaWRcclxuXHRcdFx0XHRcdD8gdy5qUXVlcnkoICcjJyArIE1vZGFscy5jc3NfZXNjYXBlKCBtb2RhbF9pZCApIClcclxuXHRcdFx0XHRcdDogdy5qUXVlcnkoIG1vZGFsX2VsICk7XHJcblxyXG5cdFx0XHRcdGlmICggJG0gJiYgJG0ud3BiY19teV9tb2RhbCApIHtcclxuXHRcdFx0XHRcdCRtLndwYmNfbXlfbW9kYWwoICdoaWRlJyApO1xyXG5cdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fVxyXG5cdFx0fSBjYXRjaCAoIF9lICkge1xyXG5cdFx0fVxyXG5cclxuXHRcdG1vZGFsX2VsLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XHJcblx0XHRtb2RhbF9lbC5zZXRBdHRyaWJ1dGUoICdhcmlhLWhpZGRlbicsICd0cnVlJyApO1xyXG5cdFx0Y29uc3QgZm9jdXNfcmV0dXJuX3RhcmdldCA9IGZhbGxiYWNrX2ZvY3VzX3RhcmdldHMuZ2V0KCBtb2RhbF9lbCApO1xyXG5cdFx0ZmFsbGJhY2tfZm9jdXNfdGFyZ2V0cy5kZWxldGUoIG1vZGFsX2VsICk7XHJcblx0XHRpZiAoIGZvY3VzX3JldHVybl90YXJnZXQ/LmlzQ29ubmVjdGVkICYmIGZvY3VzX3JldHVybl90YXJnZXQuZ2V0Q2xpZW50UmVjdHMoKS5sZW5ndGggJiYgISBmb2N1c19yZXR1cm5fdGFyZ2V0Lm1hdGNoZXMoICc6ZGlzYWJsZWQnICkgKSB7XHJcblx0XHRcdGZvY3VzX3JldHVybl90YXJnZXQuZm9jdXMoKTtcclxuXHRcdH1cclxuXHR9O1xyXG5cclxufSggd2luZG93LCBkb2N1bWVudCApKTtcclxuIl0sIm1hcHBpbmdzIjoiOztBQUFBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNDLFdBQVVBLENBQUMsRUFBRUMsQ0FBQyxFQUFFO0VBQ2hCLFlBQVk7O0VBRVosTUFBTUMsSUFBSSxHQUFJRixDQUFDLENBQUNHLGFBQWEsR0FBR0gsQ0FBQyxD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
