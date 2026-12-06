"use strict";

/**
 * Neutral Booking Form publishing modal controller.
 *
 * @package Booking Calendar
 * @since   11.6.0
 */
(function ($, window, document) {
  'use strict';

  var last_trigger = null;
  var pages_request = null;

  /**
   * Return localized publishing configuration.
   *
   * @return {Object} Publishing configuration.
   */
  function get_config() {
    return window.wpbc_publish_booking_form_vars || {};
  }

  /**
   * Normalize a localized WordPress flag to a strict boolean.
   *
   * wp_localize_script() serializes scalar configuration values as strings,
   * so the disabled value arrives as "0", which is otherwise truthy in
   * JavaScript.
   *
   * @param {*} flag_value Localized flag value.
   *
   * @return {boolean} True only for an explicitly enabled flag.
   */
  function is_true_flag(flag_value) {
    return true === flag_value || 1 === flag_value || '1' === flag_value || 'true' === String(flag_value).toLowerCase();
  }

  /**
   * Return the native publishing modal.
   *
   * @return {jQuery} Modal element.
   */
  function get_modal() {
    return $(get_config().modal_selector || '#wpbc_publish_booking_form__modal');
  }

  /**
   * Escape plain text before inserting it into status markup.
   *
   * @param {string} message Plain text.
   *
   * @return {string} Escaped text.
   */
  function escape_html(message) {
    return $('<div>').text(String(message || '')).html();
  }

  /**
   * Extract a sanitized Booking Form name from a shortcode.
   *
   * @param {string} shortcode_raw Raw Booking shortcode.
   *
   * @return {string} Sanitized form name.
   */
  function get_form_name(shortcode_raw) {
    var match = String(shortcode_raw || '').match(/\bform_type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+))/i);
    var form_name = match ? match[1] || match[2] || match[3] || '' : '';
    form_name = String(form_name).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return form_name || 'standard';
  }

  /**
   * Reset the modal to its initial chooser state.
   *
   * @return {void}
   */
  function reset_modal() {
    var $modal = get_modal();
    var $page_list = $modal.find('[data-wpbc-publish-booking-form-page-list]');
    if (pages_request && 'function' === typeof pages_request.abort) {
      pages_request.abort();
    }
    pages_request = null;
    $modal.find('.wpbc_publish_booking_form__notice').empty();
    $modal.find('.wpbc_publish_booking_form__panel').hide();
    $modal.find('.wpbc_publish_booking_form__result_actions').hide();
    $modal.find('[data-wpbc-publish-booking-form-open-page], [data-wpbc-publish-booking-form-edit-page]').hide().attr('href', '#');
    $modal.find('.wpbc_publish_booking_form__chooser').show();
    $modal.find('.modal-footer').hide();
    $page_list.find('option:not(:first)').remove();
    $page_list.val('0').prop('disabled', true);
    $modal.find('#wpbc_publish_booking_form_page_title').val('');
    set_busy(false);
  }

  /**
   * Toggle all publishing controls while a request is active.
   *
   * @param {boolean} is_busy Whether publishing is active.
   *
   * @return {void}
   */
  function set_busy(is_busy) {
    get_modal().find('[data-wpbc-publish-booking-form-mode], [data-wpbc-publish-booking-form-submit], [data-wpbc-publish-booking-form-back]').prop('disabled', Boolean(is_busy)).attr('aria-disabled', is_busy ? 'true' : 'false');
  }

  /**
   * Render a plain error inside the native modal.
   *
   * @param {string} message Error message.
   *
   * @return {void}
   */
  function show_error(message) {
    get_modal().find('.wpbc_publish_booking_form__notice').html('<div class="wpbc-settings-notice notice-error">' + escape_html(message) + '</div>');
  }

  /**
   * Show the Booking Calendar mini spinner and loading label.
   *
   * @return {void}
   */
  function show_loading(loading_message) {
    var i18n = get_config().i18n || {};
    get_modal().find('.wpbc_publish_booking_form__notice').html('<div class="wpbc_spins_loading_container wpbc_publish_booking_form__loading" role="status">' + '<div class="wpbc_booking_form_spin_loader" aria-hidden="true"><div class="wpbc_spins_loader_wrapper"><div class="wpbc_one_spin_loader_mini2"></div></div></div>' + '<span>' + escape_html(loading_message || i18n.loading || 'Publishing booking form') + '...</span>' + '</div>');
  }

  /**
   * Load the editable WordPress pages through the authorized endpoint.
   *
   * Page titles are intentionally absent from the initial catalog markup. The
   * live-demo guard runs before this request on the client and again before the
   * page query on the server.
   *
   * @return {void}
   */
  function load_publishable_pages() {
    var config = get_config();
    var i18n = config.i18n || {};
    var $modal = get_modal();
    var $page_list = $modal.find('[data-wpbc-publish-booking-form-page-list]');
    if (is_true_flag(config.is_demo)) {
      show_error(i18n.demo_error || 'In the demo versions this operation is not allowed.');
      return;
    }
    set_busy(true);
    show_loading(i18n.loading_pages || 'Loading pages');
    pages_request = $.ajax({
      url: config.ajax_url || window.ajaxurl || '',
      method: 'POST',
      dataType: 'json',
      data: {
        action: config.pages_action || 'WPBC_AJX_GET_PUBLISHABLE_PAGES',
        nonce: config.nonce || ''
      }
    }).done(function (response) {
      var result = response && response.data ? response.data : {};
      var pages = Array.isArray(result.pages) ? result.pages : [];
      if (!response || !response.success) {
        show_error(result.message || i18n.generic_error || 'Unable to load pages.');
        return;
      }
      $page_list.find('option:not(:first)').remove();
      $.each(pages, function (index, page) {
        $('<option>').val(parseInt(page.id, 10) || 0).text(String(page.title || '')).appendTo($page_list);
      });
      $modal.find('.wpbc_publish_booking_form__notice').empty();
      $page_list.prop('disabled', !pages.length);
      if (pages.length) {
        $page_list.trigger('focus');
      } else {
        show_error(i18n.no_pages || 'No editable pages are available.');
      }
    }).fail(function (xhr, request_status) {
      var response = xhr && xhr.responseJSON ? xhr.responseJSON : {};
      var result = response && response.data ? response.data : {};
      if ('abort' !== request_status) {
        show_error(result.message || i18n.generic_error || 'Unable to load pages.');
      }
    }).always(function () {
      pages_request = null;
      set_busy(false);
    });
  }

  /**
   * Open one create or edit panel.
   *
   * @param {string} publish_mode Create or edit.
   *
   * @return {void}
   */
  function open_mode(publish_mode) {
    var $modal = get_modal();
    var $panel;
    if ('create' !== publish_mode && 'edit' !== publish_mode) {
      return;
    }
    $modal.find('.wpbc_publish_booking_form__notice').empty();
    $modal.find('.wpbc_publish_booking_form__chooser, .wpbc_publish_booking_form__panel, .wpbc_publish_booking_form__result_actions').hide();
    $panel = $modal.find('.wpbc_publish_booking_form__panel--' + publish_mode).show();
    $modal.find('.modal-footer').show();
    if ('edit' === publish_mode) {
      load_publishable_pages();
    } else {
      $panel.find('select, input, button').filter(':visible').first().trigger('focus');
    }
  }

  /**
   * Return the chooser without closing the modal.
   *
   * @return {void}
   */
  function go_back() {
    reset_modal();
    get_modal().find('[data-wpbc-publish-booking-form-mode="edit"]').trigger('focus');
  }

  /**
   * Publish the current Resource shortcode through the neutral endpoint.
   *
   * @param {string} publish_mode Create or edit.
   *
   * @return {void}
   */
  function submit_publish(publish_mode) {
    var config = get_config();
    var i18n = config.i18n || {};
    var $modal = get_modal();
    var request_data = {
      action: config.action || 'WPBC_AJX_PUBLISH_BOOKING_FORM',
      nonce: config.nonce || '',
      publish_mode: publish_mode,
      resource_id: $modal.find('[data-wpbc-publish-booking-form-resource-id]').val() || 0,
      form_name: $modal.find('[data-wpbc-publish-booking-form-form-name]').val() || 'standard',
      shortcode_raw: $modal.find('[data-wpbc-publish-booking-form-shortcode]').val() || '',
      page_id: $modal.find('#wpbc_publish_booking_form_page_id').val() || 0,
      page_title: $modal.find('#wpbc_publish_booking_form_page_title').val() || ''
    };
    if (is_true_flag(config.is_demo)) {
      show_error(i18n.demo_error || 'In the demo versions this operation is not allowed.');
      return;
    }
    if ('edit' === publish_mode && !parseInt(request_data.page_id, 10)) {
      show_error(i18n.select_page || 'Please select an existing page.');
      return;
    }
    if ('create' === publish_mode && '' === String(request_data.page_title).trim()) {
      show_error(i18n.enter_page_title || 'Please enter a page title.');
      return;
    }
    set_busy(true);
    show_loading(i18n.loading || 'Publishing booking form');
    $.ajax({
      url: config.ajax_url || window.ajaxurl || '',
      method: 'POST',
      dataType: 'json',
      data: request_data
    }).done(function (response) {
      var result = response && response.data ? response.data : {};
      if (!response || !response.success) {
        show_error(result.message || i18n.generic_error || 'Unable to publish the booking form.');
        return;
      }
      $modal.find('.wpbc_publish_booking_form__notice').html('<div class="wpbc-settings-notice notice-success">' + (result.message || '') + '</div>');
      $modal.find('.wpbc_publish_booking_form__chooser, .wpbc_publish_booking_form__panel').hide();
      $modal.find('.modal-footer').hide();
      if (result.view_url) {
        $modal.find('[data-wpbc-publish-booking-form-open-page]').attr('href', result.view_url).show();
      }
      if (result.edit_url) {
        $modal.find('[data-wpbc-publish-booking-form-edit-page]').attr('href', result.edit_url).show();
      }
      $modal.find('.wpbc_publish_booking_form__result_actions').show().find('a:visible').first().trigger('focus');
    }).fail(function (xhr) {
      var response = xhr && xhr.responseJSON ? xhr.responseJSON : {};
      var result = response && response.data ? response.data : {};
      show_error(result.message || i18n.generic_error || 'Unable to publish the booking form.');
    }).always(function () {
      set_busy(false);
    });
  }

  /**
   * Open the neutral publishing modal for one Booking Resource.
   *
   * @param {number|string} resource_id   Booking Resource ID.
   * @param {string}        shortcode_raw Raw Booking shortcode.
   * @param {HTMLElement}   trigger       Optional opening control.
   *
   * @return {void}
   */
  function open_modal(resource_id, shortcode_raw, trigger) {
    var config = get_config();
    var i18n = config.i18n || {};
    var $modal = get_modal();
    if (!$modal.length || 'function' !== typeof $modal.wpbc_my_modal) {
      window.alert(i18n.generic_error || 'Publishing dialog is not available.');
      return;
    }
    last_trigger = trigger && document.contains(trigger) ? trigger : document.activeElement;
    reset_modal();
    $modal.find('[data-wpbc-publish-booking-form-resource-id]').val(parseInt(resource_id, 10) || 0);
    $modal.find('[data-wpbc-publish-booking-form-form-name]').val(get_form_name(shortcode_raw));
    $modal.find('[data-wpbc-publish-booking-form-shortcode]').val(String(shortcode_raw || ''));
    $modal.off('hidden.wpbc.modal.wpbcPublishBookingForm hidden.bs.modal.wpbcPublishBookingForm').one('hidden.wpbc.modal.wpbcPublishBookingForm hidden.bs.modal.wpbcPublishBookingForm', function () {
      if (last_trigger && document.contains(last_trigger)) {
        last_trigger.focus();
      }
      last_trigger = null;
    });
    $modal.wpbc_my_modal('show');
    window.setTimeout(function () {
      $modal.find('[data-wpbc-publish-booking-form-mode="edit"]').trigger('focus');
    }, 0);
  }
  $(document).on('click', '[data-wpbc-publish-booking-form-mode]', function () {
    open_mode($(this).attr('data-wpbc-publish-booking-form-mode') || '');
  });
  $(document).on('click', '[data-wpbc-publish-booking-form-submit]', function () {
    submit_publish($(this).attr('data-wpbc-publish-booking-form-submit') || '');
  });
  $(document).on('click', '[data-wpbc-publish-booking-form-back]', function () {
    go_back();
  });
  window.wpbc_publish_booking_form__open = open_modal;
})(jQuery, window, document);
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5jbHVkZXMvcHVibGlzaC9fb3V0L3dwYmMtcHVibGlzaC1ib29raW5nLWZvcm0uanMiLCJuYW1lcyI6WyIkIiwid2luZG93IiwiZG9jdW1lbnQiLCJsYXN0X3RyaWdnZXIiLCJwYWdlc19yZXF1ZXN0IiwiZ2V0X2NvbmZpZyIsIndwYmNfcHVibGlzaF9ib29raW5nX2Zvcm1fdmFycyIsImlzX3RydWVfZmxhZyIsImZsYWdfdmFsdWUiLCJTdHJpbmciLCJ0b0xvd2VyQ2FzZSIsImdldF9tb2RhbCIsIm1vZGFsX3NlbGVjdG9yIiwiZXNjYXBlX2h0bWwiLCJtZXNzYWdlIiwidGV4dCIsImh0bWwiLCJnZXRfZm9ybV9uYW1lIiwic2hvcnRjb2RlX3JhdyIsIm1hdGNoIiwiZm9ybV9uYW1lIiwicmVwbGFjZSIsInJlc2V0X21vZGFsIiwiJG1vZGFsIiwiJHBhZ2VfbGlzdCIsImZpbmQiLCJhYm9ydCIsImVtcHR5IiwiaGlkZSIsImF0dHIiLCJzaG93IiwicmVtb3ZlIiwidmFsIiwicHJvcCIsInNldF9idXN5IiwiaXNfYnVzeSIsIkJvb2xlYW4iLCJzaG93X2Vycm9yIiwic2hvd19sb2FkaW5nIiwibG9hZGluZ19tZXNzYWdlIiwiaTE4biIsImxvYWRpbmciLCJsb2FkX3B1Ymxpc2hhYmxlX3BhZ2VzIiwiY29uZmlnIiwiaXNfZGVtbyIsImRlbW9fZXJyb3IiLCJsb2FkaW5nX3BhZ2VzIiwiYWpheCIsInVybCIsImFqYXhfdXJsIiwiYWpheHVybCIsIm1ldGhvZCIsImRhdGFUeXBlIiwiZGF0YSIsImFjdGlvbiIsInBhZ2VzX2FjdGlvbiIsIm5vbmNlIiwiZG9uZSIsInJlc3BvbnNlIiwicmVzdWx0IiwicGFnZXMiLCJBcnJheSIsImlzQXJyYXkiLCJzdWNjZXNzIiwiZ2VuZXJpY19lcnJvciIsImVhY2giLCJpbmRleCIsInBhZ2UiLCJwYXJzZUludCIsImlkIiwidGl0bGUiLCJhcHBlbmRUbyIsImxlbmd0aCIsInRyaWdnZXIiLCJub19wYWdlcyIsImZhaWwiLCJ4aHIiLCJyZXF1ZXN0X3N0YXR1cyIsInJlc3BvbnNlSlNPTiIsImFsd2F5cyIsIm9wZW5fbW9kZSIsInB1Ymxpc2hfbW9kZSIsIiRwYW5lbCIsImZpbHRlciIsImZpcnN0IiwiZ29fYmFjayIsInN1Ym1pdF9wdWJsaXNoIiwicmVxdWVzdF9kYXRhIiwicmVzb3VyY2VfaWQiLCJwYWdlX2lkIiwicGFnZV90aXRsZSIsInNlbGVjdF9wYWdlIiwidHJpbSIsImVudGVyX3BhZ2VfdGl0bGUiLCJ2aWV3X3VybCIsImVkaXRfdXJsIiwib3Blbl9tb2RhbCIsIndwYmNfbXlfbW9kYWwiLCJhbGVydCIsImNvbnRhaW5zIiwiYWN0aXZlRWxlbWVudCIsIm9mZiIsIm9uZSIsImZvY3VzIiwic2V0VGltZW91dCIsIm9uIiwid3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fb3BlbiIsImpRdWVyeSJdLCJzb3VyY2VzIjpbImluY2x1ZGVzL3B1Ymxpc2gvX3NyYy93cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLmpzIl0sInNvdXJjZXNDb250ZW50IjpbIi8qKlxuICogTmV1dHJhbCBCb29raW5nIEZvcm0gcHVibGlzaGluZyBtb2RhbCBjb250cm9sbGVyLlxuICpcbiAqIEBwYWNrYWdlIEJvb2tpbmcgQ2FsZW5kYXJcbiAqIEBzaW5jZSAgIDExLjYuMFxuICovXG4oIGZ1bmN0aW9uKCAkLCB3aW5kb3csIGRvY3VtZW50ICkge1xuXHQndXNlIHN0cmljdCc7XG5cblx0dmFyIGxhc3RfdHJpZ2dlciA9IG51bGw7XG5cdHZhciBwYWdlc19yZXF1ZXN0ID0gbnVsbDtcblxuXHQvKipcblx0ICogUmV0dXJuIGxvY2FsaXplZCBwdWJsaXNoaW5nIGNvbmZpZ3VyYXRpb24uXG5cdCAqXG5cdCAqIEByZXR1cm4ge09iamVjdH0gUHVibGlzaGluZyBjb25maWd1cmF0aW9uLlxuXHQgKi9cblx0ZnVuY3Rpb24gZ2V0X2NvbmZpZygpIHtcblx0XHRyZXR1cm4gd2luZG93LndwYmNfcHVibGlzaF9ib29raW5nX2Zvcm1fdmFycyB8fCB7fTtcblx0fVxuXG5cdC8qKlxuXHQgKiBOb3JtYWxpemUgYSBsb2NhbGl6ZWQgV29yZFByZXNzIGZsYWcgdG8gYSBzdHJpY3QgYm9vbGVhbi5cblx0ICpcblx0ICogd3BfbG9jYWxpemVfc2NyaXB0KCkgc2VyaWFsaXplcyBzY2FsYXIgY29uZmlndXJhdGlvbiB2YWx1ZXMgYXMgc3RyaW5ncyxcblx0ICogc28gdGhlIGRpc2FibGVkIHZhbHVlIGFycml2ZXMgYXMgXCIwXCIsIHdoaWNoIGlzIG90aGVyd2lzZSB0cnV0aHkgaW5cblx0ICogSmF2YVNjcmlwdC5cblx0ICpcblx0ICogQHBhcmFtIHsqfSBmbGFnX3ZhbHVlIExvY2FsaXplZCBmbGFnIHZhbHVlLlxuXHQgKlxuXHQgKiBAcmV0dXJuIHtib29sZWFufSBUcnVlIG9ubHkgZm9yIGFuIGV4cGxpY2l0bHkgZW5hYmxlZCBmbGFnLlxuXHQgKi9cblx0ZnVuY3Rpb24gaXNfdHJ1ZV9mbGFnKCBmbGFnX3ZhbHVlICkge1xuXHRcdHJldHVybiB0cnVlID09PSBmbGFnX3ZhbHVlIHx8IDEgPT09IGZsYWdfdmFsdWUgfHwgJzEnID09PSBmbGFnX3ZhbHVlIHx8ICd0cnVlJyA9PT0gU3RyaW5nKCBmbGFnX3ZhbHVlICkudG9Mb3dlckNhc2UoKTtcblx0fVxuXG5cdC8qKlxuXHQgKiBSZXR1cm4gdGhlIG5hdGl2ZSBwdWJsaXNoaW5nIG1vZGFsLlxuXHQgKlxuXHQgKiBAcmV0dXJuIHtqUXVlcnl9IE1vZGFsIGVsZW1lbnQuXG5cdCAqL1xuXHRmdW5jdGlvbiBnZXRfbW9kYWwoKSB7XG5cdFx0cmV0dXJuICQoIGdldF9jb25maWcoKS5tb2RhbF9zZWxlY3RvciB8fCAnI3dwYmNfcHVibGlzaF9ib29raW5nX2Zvcm1fX21vZGFsJyApO1xuXHR9XG5cblx0LyoqXG5cdCAqIEVzY2FwZSBwbGFpbiB0ZXh0IGJlZm9yZSBpbnNlcnRpbmcgaXQgaW50byBzdGF0dXMgbWFya3VwLlxuXHQgKlxuXHQgKiBAcGFyYW0ge3N0cmluZ30gbWVzc2FnZSBQbGFpbiB0ZXh0LlxuXHQgKlxuXHQgKiBAcmV0dXJuIHtzdHJpbmd9IEVzY2FwZWQgdGV4dC5cblx0ICovXG5cdGZ1bmN0aW9uIGVzY2FwZV9odG1sKCBtZXNzYWdlICkge1xuXHRcdHJldHVybiAkKCAnPGRpdj4nICkudGV4dCggU3RyaW5nKCBtZXNzYWdlIHx8ICcnICkgKS5odG1sKCk7XG5cdH1cblxuXHQvKipcblx0ICogRXh0cmFjdCBhIHNhbml0aXplZCBCb29raW5nIEZvcm0gbmFtZSBmcm9tIGEgc2hvcnRjb2RlLlxuXHQgKlxuXHQgKiBAcGFyYW0ge3N0cmluZ30gc2hvcnRjb2RlX3JhdyBSYXcgQm9va2luZyBzaG9ydGNvZGUuXG5cdCAqXG5cdCAqIEByZXR1cm4ge3N0cmluZ30gU2FuaXRpemVkIGZvcm0gbmFtZS5cblx0ICovXG5cdGZ1bmN0aW9uIGdldF9mb3JtX25hbWUoIHNob3J0Y29kZV9yYXcgKSB7XG5cdFx0dmFyIG1hdGNoID0gU3RyaW5nKCBzaG9ydGNvZGVfcmF3IHx8ICcnICkubWF0Y2goIC9cXGJmb3JtX3R5cGVcXHMqPVxccyooPzpcIihbXlwiXSopXCJ8JyhbXiddKiknfChbXlxcc1xcXV0rKSkvaSApO1xuXHRcdHZhciBmb3JtX25hbWUgPSBtYXRjaCA/ICggbWF0Y2hbIDEgXSB8fCBtYXRjaFsgMiBdIHx8IG1hdGNoWyAzIF0gfHwgJycgKSA6ICcnO1xuXG5cdFx0Zm9ybV9uYW1lID0gU3RyaW5nKCBmb3JtX25hbWUgKS50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoIC9bXmEtejAtOV8tXS9nLCAnJyApO1xuXG5cdFx0cmV0dXJuIGZvcm1fbmFtZSB8fCAnc3RhbmRhcmQnO1xuXHR9XG5cblx0LyoqXG5cdCAqIFJlc2V0IHRoZSBtb2RhbCB0byBpdHMgaW5pdGlhbCBjaG9vc2VyIHN0YXRlLlxuXHQgKlxuXHQgKiBAcmV0dXJuIHt2b2lkfVxuXHQgKi9cblx0ZnVuY3Rpb24gcmVzZXRfbW9kYWwoKSB7XG5cdFx0dmFyICRtb2RhbCA9IGdldF9tb2RhbCgpO1xuXHRcdHZhciAkcGFnZV9saXN0ID0gJG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLXBhZ2UtbGlzdF0nICk7XG5cblx0XHRpZiAoIHBhZ2VzX3JlcXVlc3QgJiYgJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mIHBhZ2VzX3JlcXVlc3QuYWJvcnQgKSB7XG5cdFx0XHRwYWdlc19yZXF1ZXN0LmFib3J0KCk7XG5cdFx0fVxuXHRcdHBhZ2VzX3JlcXVlc3QgPSBudWxsO1xuXG5cdFx0JG1vZGFsLmZpbmQoICcud3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fbm90aWNlJyApLmVtcHR5KCk7XG5cdFx0JG1vZGFsLmZpbmQoICcud3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fcGFuZWwnICkuaGlkZSgpO1xuXHRcdCRtb2RhbC5maW5kKCAnLndwYmNfcHVibGlzaF9ib29raW5nX2Zvcm1fX3Jlc3VsdF9hY3Rpb25zJyApLmhpZGUoKTtcblx0XHQkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtcHVibGlzaC1ib29raW5nLWZvcm0tb3Blbi1wYWdlXSwgW2RhdGEtd3BiYy1wdWJsaXNoLWJvb2tpbmctZm9ybS1lZGl0LXBhZ2VdJyApLmhpZGUoKS5hdHRyKCAnaHJlZicsICcjJyApO1xuXHRcdCRtb2RhbC5maW5kKCAnLndwYmNfcHVibGlzaF9ib29raW5nX2Zvcm1fX2Nob29zZXInICkuc2hvdygpO1xuXHRcdCRtb2RhbC5maW5kKCAnLm1vZGFsLWZvb3RlcicgKS5oaWRlKCk7XG5cdFx0JHBhZ2VfbGlzdC5maW5kKCAnb3B0aW9uOm5vdCg6Zmlyc3QpJyApLnJlbW92ZSgpO1xuXHRcdCRwYWdlX2xpc3QudmFsKCAnMCcgKS5wcm9wKCAnZGlzYWJsZWQnLCB0cnVlICk7XG5cdFx0JG1vZGFsLmZpbmQoICcjd3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9wYWdlX3RpdGxlJyApLnZhbCggJycgKTtcblx0XHRzZXRfYnVzeSggZmFsc2UgKTtcblx0fVxuXG5cdC8qKlxuXHQgKiBUb2dnbGUgYWxsIHB1Ymxpc2hpbmcgY29udHJvbHMgd2hpbGUgYSByZXF1ZXN0IGlzIGFjdGl2ZS5cblx0ICpcblx0ICogQHBhcmFtIHtib29sZWFufSBpc19idXN5IFdoZXRoZXIgcHVibGlzaGluZyBpcyBhY3RpdmUuXG5cdCAqXG5cdCAqIEByZXR1cm4ge3ZvaWR9XG5cdCAqL1xuXHRmdW5jdGlvbiBzZXRfYnVzeSggaXNfYnVzeSApIHtcblx0XHRnZXRfbW9kYWwoKS5maW5kKCAnW2RhdGEtd3BiYy1wdWJsaXNoLWJvb2tpbmctZm9ybS1tb2RlXSwgW2RhdGEtd3BiYy1wdWJsaXNoLWJvb2tpbmctZm9ybS1zdWJtaXRdLCBbZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLWJhY2tdJyApXG5cdFx0XHQucHJvcCggJ2Rpc2FibGVkJywgQm9vbGVhbiggaXNfYnVzeSApIClcblx0XHRcdC5hdHRyKCAnYXJpYS1kaXNhYmxlZCcsIGlzX2J1c3kgPyAndHJ1ZScgOiAnZmFsc2UnICk7XG5cdH1cblxuXHQvKipcblx0ICogUmVuZGVyIGEgcGxhaW4gZXJyb3IgaW5zaWRlIHRoZSBuYXRpdmUgbW9kYWwuXG5cdCAqXG5cdCAqIEBwYXJhbSB7c3RyaW5nfSBtZXNzYWdlIEVycm9yIG1lc3NhZ2UuXG5cdCAqXG5cdCAqIEByZXR1cm4ge3ZvaWR9XG5cdCAqL1xuXHRmdW5jdGlvbiBzaG93X2Vycm9yKCBtZXNzYWdlICkge1xuXHRcdGdldF9tb2RhbCgpLmZpbmQoICcud3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fbm90aWNlJyApLmh0bWwoXG5cdFx0XHQnPGRpdiBjbGFzcz1cIndwYmMtc2V0dGluZ3Mtbm90aWNlIG5vdGljZS1lcnJvclwiPicgKyBlc2NhcGVfaHRtbCggbWVzc2FnZSApICsgJzwvZGl2Pidcblx0XHQpO1xuXHR9XG5cblx0LyoqXG5cdCAqIFNob3cgdGhlIEJvb2tpbmcgQ2FsZW5kYXIgbWluaSBzcGlubmVyIGFuZCBsb2FkaW5nIGxhYmVsLlxuXHQgKlxuXHQgKiBAcmV0dXJuIHt2b2lkfVxuXHQgKi9cblx0ZnVuY3Rpb24gc2hvd19sb2FkaW5nKCBsb2FkaW5nX21lc3NhZ2UgKSB7XG5cdFx0dmFyIGkxOG4gPSBnZXRfY29uZmlnKCkuaTE4biB8fCB7fTtcblxuXHRcdGdldF9tb2RhbCgpLmZpbmQoICcud3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fbm90aWNlJyApLmh0bWwoXG5cdFx0XHQnPGRpdiBjbGFzcz1cIndwYmNfc3BpbnNfbG9hZGluZ19jb250YWluZXIgd3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fbG9hZGluZ1wiIHJvbGU9XCJzdGF0dXNcIj4nICtcblx0XHRcdFx0JzxkaXYgY2xhc3M9XCJ3cGJjX2Jvb2tpbmdfZm9ybV9zcGluX2xvYWRlclwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPjxkaXYgY2xhc3M9XCJ3cGJjX3NwaW5zX2xvYWRlcl93cmFwcGVyXCI+PGRpdiBjbGFzcz1cIndwYmNfb25lX3NwaW5fbG9hZGVyX21pbmkyXCI+PC9kaXY+PC9kaXY+PC9kaXY+JyArXG5cdFx0XHRcdCc8c3Bhbj4nICsgZXNjYXBlX2h0bWwoIGxvYWRpbmdfbWVzc2FnZSB8fCBpMThuLmxvYWRpbmcgfHwgJ1B1Ymxpc2hpbmcgYm9va2luZyBmb3JtJyApICsgJy4uLjwvc3Bhbj4nICtcblx0XHRcdCc8L2Rpdj4nXG5cdFx0KTtcblx0fVxuXG5cdC8qKlxuXHQgKiBMb2FkIHRoZSBlZGl0YWJsZSBXb3JkUHJlc3MgcGFnZXMgdGhyb3VnaCB0aGUgYXV0aG9yaXplZCBlbmRwb2ludC5cblx0ICpcblx0ICogUGFnZSB0aXRsZXMgYXJlIGludGVudGlvbmFsbHkgYWJzZW50IGZyb20gdGhlIGluaXRpYWwgY2F0YWxvZyBtYXJrdXAuIFRoZVxuXHQgKiBsaXZlLWRlbW8gZ3VhcmQgcnVucyBiZWZvcmUgdGhpcyByZXF1ZXN0IG9uIHRoZSBjbGllbnQgYW5kIGFnYWluIGJlZm9yZSB0aGVcblx0ICogcGFnZSBxdWVyeSBvbiB0aGUgc2VydmVyLlxuXHQgKlxuXHQgKiBAcmV0dXJuIHt2b2lkfVxuXHQgKi9cblx0ZnVuY3Rpb24gbG9hZF9wdWJsaXNoYWJsZV9wYWdlcygpIHtcblx0XHR2YXIgY29uZmlnID0gZ2V0X2NvbmZpZygpO1xuXHRcdHZhciBpMThuID0gY29uZmlnLmkxOG4gfHwge307XG5cdFx0dmFyICRtb2RhbCA9IGdldF9tb2RhbCgpO1xuXHRcdHZhciAkcGFnZV9saXN0ID0gJG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLXBhZ2UtbGlzdF0nICk7XG5cblx0XHRpZiAoIGlzX3RydWVfZmxhZyggY29uZmlnLmlzX2RlbW8gKSApIHtcblx0XHRcdHNob3dfZXJyb3IoIGkxOG4uZGVtb19lcnJvciB8fCAnSW4gdGhlIGRlbW8gdmVyc2lvbnMgdGhpcyBvcGVyYXRpb24gaXMgbm90IGFsbG93ZWQuJyApO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblxuXHRcdHNldF9idXN5KCB0cnVlICk7XG5cdFx0c2hvd19sb2FkaW5nKCBpMThuLmxvYWRpbmdfcGFnZXMgfHwgJ0xvYWRpbmcgcGFnZXMnICk7XG5cblx0XHRwYWdlc19yZXF1ZXN0ID0gJC5hamF4KFxuXHRcdFx0e1xuXHRcdFx0XHR1cmw6IGNvbmZpZy5hamF4X3VybCB8fCB3aW5kb3cuYWpheHVybCB8fCAnJyxcblx0XHRcdFx0bWV0aG9kOiAnUE9TVCcsXG5cdFx0XHRcdGRhdGFUeXBlOiAnanNvbicsXG5cdFx0XHRcdGRhdGE6IHtcblx0XHRcdFx0XHRhY3Rpb246IGNvbmZpZy5wYWdlc19hY3Rpb24gfHwgJ1dQQkNfQUpYX0dFVF9QVUJMSVNIQUJMRV9QQUdFUycsXG5cdFx0XHRcdFx0bm9uY2U6IGNvbmZpZy5ub25jZSB8fCAnJ1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0KS5kb25lKFxuXHRcdFx0ZnVuY3Rpb24oIHJlc3BvbnNlICkge1xuXHRcdFx0XHR2YXIgcmVzdWx0ID0gcmVzcG9uc2UgJiYgcmVzcG9uc2UuZGF0YSA/IHJlc3BvbnNlLmRhdGEgOiB7fTtcblx0XHRcdFx0dmFyIHBhZ2VzID0gQXJyYXkuaXNBcnJheSggcmVzdWx0LnBhZ2VzICkgPyByZXN1bHQucGFnZXMgOiBbXTtcblxuXHRcdFx0XHRpZiAoICEgcmVzcG9uc2UgfHwgISByZXNwb25zZS5zdWNjZXNzICkge1xuXHRcdFx0XHRcdHNob3dfZXJyb3IoIHJlc3VsdC5tZXNzYWdlIHx8IGkxOG4uZ2VuZXJpY19lcnJvciB8fCAnVW5hYmxlIHRvIGxvYWQgcGFnZXMuJyApO1xuXHRcdFx0XHRcdHJldHVybjtcblx0XHRcdFx0fVxuXG5cdFx0XHRcdCRwYWdlX2xpc3QuZmluZCggJ29wdGlvbjpub3QoOmZpcnN0KScgKS5yZW1vdmUoKTtcblx0XHRcdFx0JC5lYWNoKFxuXHRcdFx0XHRcdHBhZ2VzLFxuXHRcdFx0XHRcdGZ1bmN0aW9uKCBpbmRleCwgcGFnZSApIHtcblx0XHRcdFx0XHRcdCQoICc8b3B0aW9uPicgKS52YWwoIHBhcnNlSW50KCBwYWdlLmlkLCAxMCApIHx8IDAgKS50ZXh0KCBTdHJpbmcoIHBhZ2UudGl0bGUgfHwgJycgKSApLmFwcGVuZFRvKCAkcGFnZV9saXN0ICk7XG5cdFx0XHRcdFx0fVxuXHRcdFx0XHQpO1xuXG5cdFx0XHRcdCRtb2RhbC5maW5kKCAnLndwYmNfcHVibGlzaF9ib29raW5nX2Zvcm1fX25vdGljZScgKS5lbXB0eSgpO1xuXHRcdFx0XHQkcGFnZV9saXN0LnByb3AoICdkaXNhYmxlZCcsICEgcGFnZXMubGVuZ3RoICk7XG5cdFx0XHRcdGlmICggcGFnZXMubGVuZ3RoICkge1xuXHRcdFx0XHRcdCRwYWdlX2xpc3QudHJpZ2dlciggJ2ZvY3VzJyApO1xuXHRcdFx0XHR9IGVsc2Uge1xuXHRcdFx0XHRcdHNob3dfZXJyb3IoIGkxOG4ubm9fcGFnZXMgfHwgJ05vIGVkaXRhYmxlIHBhZ2VzIGFyZSBhdmFpbGFibGUuJyApO1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0KS5mYWlsKFxuXHRcdFx0ZnVuY3Rpb24oIHhociwgcmVxdWVzdF9zdGF0dXMgKSB7XG5cdFx0XHRcdHZhciByZXNwb25zZSA9IHhociAmJiB4aHIucmVzcG9uc2VKU09OID8geGhyLnJlc3BvbnNlSlNPTiA6IHt9O1xuXHRcdFx0XHR2YXIgcmVzdWx0ID0gcmVzcG9uc2UgJiYgcmVzcG9uc2UuZGF0YSA/IHJlc3BvbnNlLmRhdGEgOiB7fTtcblxuXHRcdFx0XHRpZiAoICdhYm9ydCcgIT09IHJlcXVlc3Rfc3RhdHVzICkge1xuXHRcdFx0XHRcdHNob3dfZXJyb3IoIHJlc3VsdC5tZXNzYWdlIHx8IGkxOG4uZ2VuZXJpY19lcnJvciB8fCAnVW5hYmxlIHRvIGxvYWQgcGFnZXMuJyApO1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0KS5hbHdheXMoXG5cdFx0XHRmdW5jdGlvbigpIHtcblx0XHRcdFx0cGFnZXNfcmVxdWVzdCA9IG51bGw7XG5cdFx0XHRcdHNldF9idXN5KCBmYWxzZSApO1xuXHRcdFx0fVxuXHRcdCk7XG5cdH1cblxuXHQvKipcblx0ICogT3BlbiBvbmUgY3JlYXRlIG9yIGVkaXQgcGFuZWwuXG5cdCAqXG5cdCAqIEBwYXJhbSB7c3RyaW5nfSBwdWJsaXNoX21vZGUgQ3JlYXRlIG9yIGVkaXQuXG5cdCAqXG5cdCAqIEByZXR1cm4ge3ZvaWR9XG5cdCAqL1xuXHRmdW5jdGlvbiBvcGVuX21vZGUoIHB1Ymxpc2hfbW9kZSApIHtcblx0XHR2YXIgJG1vZGFsID0gZ2V0X21vZGFsKCk7XG5cdFx0dmFyICRwYW5lbDtcblxuXHRcdGlmICggJ2NyZWF0ZScgIT09IHB1Ymxpc2hfbW9kZSAmJiAnZWRpdCcgIT09IHB1Ymxpc2hfbW9kZSApIHtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cblx0XHQkbW9kYWwuZmluZCggJy53cGJjX3B1Ymxpc2hfYm9va2luZ19mb3JtX19ub3RpY2UnICkuZW1wdHkoKTtcblx0XHQkbW9kYWwuZmluZCggJy53cGJjX3B1Ymxpc2hfYm9va2luZ19mb3JtX19jaG9vc2VyLCAud3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fcGFuZWwsIC53cGJjX3B1Ymxpc2hfYm9va2luZ19mb3JtX19yZXN1bHRfYWN0aW9ucycgKS5oaWRlKCk7XG5cdFx0JHBhbmVsID0gJG1vZGFsLmZpbmQoICcud3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fcGFuZWwtLScgKyBwdWJsaXNoX21vZGUgKS5zaG93KCk7XG5cdFx0JG1vZGFsLmZpbmQoICcubW9kYWwtZm9vdGVyJyApLnNob3coKTtcblx0XHRpZiAoICdlZGl0JyA9PT0gcHVibGlzaF9tb2RlICkge1xuXHRcdFx0bG9hZF9wdWJsaXNoYWJsZV9wYWdlcygpO1xuXHRcdH0gZWxzZSB7XG5cdFx0XHQkcGFuZWwuZmluZCggJ3NlbGVjdCwgaW5wdXQsIGJ1dHRvbicgKS5maWx0ZXIoICc6dmlzaWJsZScgKS5maXJzdCgpLnRyaWdnZXIoICdmb2N1cycgKTtcblx0XHR9XG5cdH1cblxuXHQvKipcblx0ICogUmV0dXJuIHRoZSBjaG9vc2VyIHdpdGhvdXQgY2xvc2luZyB0aGUgbW9kYWwuXG5cdCAqXG5cdCAqIEByZXR1cm4ge3ZvaWR9XG5cdCAqL1xuXHRmdW5jdGlvbiBnb19iYWNrKCkge1xuXHRcdHJlc2V0X21vZGFsKCk7XG5cdFx0Z2V0X21vZGFsKCkuZmluZCggJ1tkYXRhLXdwYmMtcHVibGlzaC1ib29raW5nLWZvcm0tbW9kZT1cImVkaXRcIl0nICkudHJpZ2dlciggJ2ZvY3VzJyApO1xuXHR9XG5cblx0LyoqXG5cdCAqIFB1Ymxpc2ggdGhlIGN1cnJlbnQgUmVzb3VyY2Ugc2hvcnRjb2RlIHRocm91Z2ggdGhlIG5ldXRyYWwgZW5kcG9pbnQuXG5cdCAqXG5cdCAqIEBwYXJhbSB7c3RyaW5nfSBwdWJsaXNoX21vZGUgQ3JlYXRlIG9yIGVkaXQuXG5cdCAqXG5cdCAqIEByZXR1cm4ge3ZvaWR9XG5cdCAqL1xuXHRmdW5jdGlvbiBzdWJtaXRfcHVibGlzaCggcHVibGlzaF9tb2RlICkge1xuXHRcdHZhciBjb25maWcgPSBnZXRfY29uZmlnKCk7XG5cdFx0dmFyIGkxOG4gPSBjb25maWcuaTE4biB8fCB7fTtcblx0XHR2YXIgJG1vZGFsID0gZ2V0X21vZGFsKCk7XG5cdFx0dmFyIHJlcXVlc3RfZGF0YSA9IHtcblx0XHRcdGFjdGlvbjogY29uZmlnLmFjdGlvbiB8fCAnV1BCQ19BSlhfUFVCTElTSF9CT09LSU5HX0ZPUk0nLFxuXHRcdFx0bm9uY2U6IGNvbmZpZy5ub25jZSB8fCAnJyxcblx0XHRcdHB1Ymxpc2hfbW9kZTogcHVibGlzaF9tb2RlLFxuXHRcdFx0cmVzb3VyY2VfaWQ6ICRtb2RhbC5maW5kKCAnW2RhdGEtd3BiYy1wdWJsaXNoLWJvb2tpbmctZm9ybS1yZXNvdXJjZS1pZF0nICkudmFsKCkgfHwgMCxcblx0XHRcdGZvcm1fbmFtZTogJG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLWZvcm0tbmFtZV0nICkudmFsKCkgfHwgJ3N0YW5kYXJkJyxcblx0XHRcdHNob3J0Y29kZV9yYXc6ICRtb2RhbC5maW5kKCAnW2RhdGEtd3BiYy1wdWJsaXNoLWJvb2tpbmctZm9ybS1zaG9ydGNvZGVdJyApLnZhbCgpIHx8ICcnLFxuXHRcdFx0cGFnZV9pZDogJG1vZGFsLmZpbmQoICcjd3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9wYWdlX2lkJyApLnZhbCgpIHx8IDAsXG5cdFx0XHRwYWdlX3RpdGxlOiAkbW9kYWwuZmluZCggJyN3cGJjX3B1Ymxpc2hfYm9va2luZ19mb3JtX3BhZ2VfdGl0bGUnICkudmFsKCkgfHwgJydcblx0XHR9O1xuXG5cdFx0aWYgKCBpc190cnVlX2ZsYWcoIGNvbmZpZy5pc19kZW1vICkgKSB7XG5cdFx0XHRzaG93X2Vycm9yKCBpMThuLmRlbW9fZXJyb3IgfHwgJ0luIHRoZSBkZW1vIHZlcnNpb25zIHRoaXMgb3BlcmF0aW9uIGlzIG5vdCBhbGxvd2VkLicgKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0aWYgKCAnZWRpdCcgPT09IHB1Ymxpc2hfbW9kZSAmJiAhIHBhcnNlSW50KCByZXF1ZXN0X2RhdGEucGFnZV9pZCwgMTAgKSApIHtcblx0XHRcdHNob3dfZXJyb3IoIGkxOG4uc2VsZWN0X3BhZ2UgfHwgJ1BsZWFzZSBzZWxlY3QgYW4gZXhpc3RpbmcgcGFnZS4nICk7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGlmICggJ2NyZWF0ZScgPT09IHB1Ymxpc2hfbW9kZSAmJiAnJyA9PT0gU3RyaW5nKCByZXF1ZXN0X2RhdGEucGFnZV90aXRsZSApLnRyaW0oKSApIHtcblx0XHRcdHNob3dfZXJyb3IoIGkxOG4uZW50ZXJfcGFnZV90aXRsZSB8fCAnUGxlYXNlIGVudGVyIGEgcGFnZSB0aXRsZS4nICk7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXG5cdFx0c2V0X2J1c3koIHRydWUgKTtcblx0XHRzaG93X2xvYWRpbmcoIGkxOG4ubG9hZGluZyB8fCAnUHVibGlzaGluZyBib29raW5nIGZvcm0nICk7XG5cblx0XHQkLmFqYXgoXG5cdFx0XHR7XG5cdFx0XHRcdHVybDogY29uZmlnLmFqYXhfdXJsIHx8IHdpbmRvdy5hamF4dXJsIHx8ICcnLFxuXHRcdFx0XHRtZXRob2Q6ICdQT1NUJyxcblx0XHRcdFx0ZGF0YVR5cGU6ICdqc29uJyxcblx0XHRcdFx0ZGF0YTogcmVxdWVzdF9kYXRhXG5cdFx0XHR9XG5cdFx0KS5kb25lKFxuXHRcdFx0ZnVuY3Rpb24oIHJlc3BvbnNlICkge1xuXHRcdFx0XHR2YXIgcmVzdWx0ID0gcmVzcG9uc2UgJiYgcmVzcG9uc2UuZGF0YSA/IHJlc3BvbnNlLmRhdGEgOiB7fTtcblxuXHRcdFx0XHRpZiAoICEgcmVzcG9uc2UgfHwgISByZXNwb25zZS5zdWNjZXNzICkge1xuXHRcdFx0XHRcdHNob3dfZXJyb3IoIHJlc3VsdC5tZXNzYWdlIHx8IGkxOG4uZ2VuZXJpY19lcnJvciB8fCAnVW5hYmxlIHRvIHB1Ymxpc2ggdGhlIGJvb2tpbmcgZm9ybS4nICk7XG5cdFx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0XHR9XG5cblx0XHRcdFx0JG1vZGFsLmZpbmQoICcud3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fbm90aWNlJyApLmh0bWwoXG5cdFx0XHRcdFx0JzxkaXYgY2xhc3M9XCJ3cGJjLXNldHRpbmdzLW5vdGljZSBub3RpY2Utc3VjY2Vzc1wiPicgKyAoIHJlc3VsdC5tZXNzYWdlIHx8ICcnICkgKyAnPC9kaXY+J1xuXHRcdFx0XHQpO1xuXHRcdFx0XHQkbW9kYWwuZmluZCggJy53cGJjX3B1Ymxpc2hfYm9va2luZ19mb3JtX19jaG9vc2VyLCAud3BiY19wdWJsaXNoX2Jvb2tpbmdfZm9ybV9fcGFuZWwnICkuaGlkZSgpO1xuXHRcdFx0XHQkbW9kYWwuZmluZCggJy5tb2RhbC1mb290ZXInICkuaGlkZSgpO1xuXG5cdFx0XHRcdGlmICggcmVzdWx0LnZpZXdfdXJsICkge1xuXHRcdFx0XHRcdCRtb2RhbC5maW5kKCAnW2RhdGEtd3BiYy1wdWJsaXNoLWJvb2tpbmctZm9ybS1vcGVuLXBhZ2VdJyApLmF0dHIoICdocmVmJywgcmVzdWx0LnZpZXdfdXJsICkuc2hvdygpO1xuXHRcdFx0XHR9XG5cdFx0XHRcdGlmICggcmVzdWx0LmVkaXRfdXJsICkge1xuXHRcdFx0XHRcdCRtb2RhbC5maW5kKCAnW2RhdGEtd3BiYy1wdWJsaXNoLWJvb2tpbmctZm9ybS1lZGl0LXBhZ2VdJyApLmF0dHIoICdocmVmJywgcmVzdWx0LmVkaXRfdXJsICkuc2hvdygpO1xuXHRcdFx0XHR9XG5cdFx0XHRcdCRtb2RhbC5maW5kKCAnLndwYmNfcHVibGlzaF9ib29raW5nX2Zvcm1fX3Jlc3VsdF9hY3Rpb25zJyApLnNob3coKS5maW5kKCAnYTp2aXNpYmxlJyApLmZpcnN0KCkudHJpZ2dlciggJ2ZvY3VzJyApO1xuXHRcdFx0fVxuXHRcdCkuZmFpbChcblx0XHRcdGZ1bmN0aW9uKCB4aHIgKSB7XG5cdFx0XHRcdHZhciByZXNwb25zZSA9IHhociAmJiB4aHIucmVzcG9uc2VKU09OID8geGhyLnJlc3BvbnNlSlNPTiA6IHt9O1xuXHRcdFx0XHR2YXIgcmVzdWx0ID0gcmVzcG9uc2UgJiYgcmVzcG9uc2UuZGF0YSA/IHJlc3BvbnNlLmRhdGEgOiB7fTtcblxuXHRcdFx0XHRzaG93X2Vycm9yKCByZXN1bHQubWVzc2FnZSB8fCBpMThuLmdlbmVyaWNfZXJyb3IgfHwgJ1VuYWJsZSB0byBwdWJsaXNoIHRoZSBib29raW5nIGZvcm0uJyApO1xuXHRcdFx0fVxuXHRcdCkuYWx3YXlzKFxuXHRcdFx0ZnVuY3Rpb24oKSB7XG5cdFx0XHRcdHNldF9idXN5KCBmYWxzZSApO1xuXHRcdFx0fVxuXHRcdCk7XG5cdH1cblxuXHQvKipcblx0ICogT3BlbiB0aGUgbmV1dHJhbCBwdWJsaXNoaW5nIG1vZGFsIGZvciBvbmUgQm9va2luZyBSZXNvdXJjZS5cblx0ICpcblx0ICogQHBhcmFtIHtudW1iZXJ8c3RyaW5nfSByZXNvdXJjZV9pZCAgIEJvb2tpbmcgUmVzb3VyY2UgSUQuXG5cdCAqIEBwYXJhbSB7c3RyaW5nfSAgICAgICAgc2hvcnRjb2RlX3JhdyBSYXcgQm9va2luZyBzaG9ydGNvZGUuXG5cdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9ICAgdHJpZ2dlciAgICAgICBPcHRpb25hbCBvcGVuaW5nIGNvbnRyb2wuXG5cdCAqXG5cdCAqIEByZXR1cm4ge3ZvaWR9XG5cdCAqL1xuXHRmdW5jdGlvbiBvcGVuX21vZGFsKCByZXNvdXJjZV9pZCwgc2hvcnRjb2RlX3JhdywgdHJpZ2dlciApIHtcblx0XHR2YXIgY29uZmlnID0gZ2V0X2NvbmZpZygpO1xuXHRcdHZhciBpMThuID0gY29uZmlnLmkxOG4gfHwge307XG5cdFx0dmFyICRtb2RhbCA9IGdldF9tb2RhbCgpO1xuXG5cdFx0aWYgKCAhICRtb2RhbC5sZW5ndGggfHwgJ2Z1bmN0aW9uJyAhPT0gdHlwZW9mICRtb2RhbC53cGJjX215X21vZGFsICkge1xuXHRcdFx0d2luZG93LmFsZXJ0KCBpMThuLmdlbmVyaWNfZXJyb3IgfHwgJ1B1Ymxpc2hpbmcgZGlhbG9nIGlzIG5vdCBhdmFpbGFibGUuJyApO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblxuXHRcdGxhc3RfdHJpZ2dlciA9IHRyaWdnZXIgJiYgZG9jdW1lbnQuY29udGFpbnMoIHRyaWdnZXIgKSA/IHRyaWdnZXIgOiBkb2N1bWVudC5hY3RpdmVFbGVtZW50O1xuXHRcdHJlc2V0X21vZGFsKCk7XG5cdFx0JG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLXJlc291cmNlLWlkXScgKS52YWwoIHBhcnNlSW50KCByZXNvdXJjZV9pZCwgMTAgKSB8fCAwICk7XG5cdFx0JG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLWZvcm0tbmFtZV0nICkudmFsKCBnZXRfZm9ybV9uYW1lKCBzaG9ydGNvZGVfcmF3ICkgKTtcblx0XHQkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtcHVibGlzaC1ib29raW5nLWZvcm0tc2hvcnRjb2RlXScgKS52YWwoIFN0cmluZyggc2hvcnRjb2RlX3JhdyB8fCAnJyApICk7XG5cblx0XHQkbW9kYWwub2ZmKCAnaGlkZGVuLndwYmMubW9kYWwud3BiY1B1Ymxpc2hCb29raW5nRm9ybSBoaWRkZW4uYnMubW9kYWwud3BiY1B1Ymxpc2hCb29raW5nRm9ybScgKVxuXHRcdFx0Lm9uZShcblx0XHRcdFx0J2hpZGRlbi53cGJjLm1vZGFsLndwYmNQdWJsaXNoQm9va2luZ0Zvcm0gaGlkZGVuLmJzLm1vZGFsLndwYmNQdWJsaXNoQm9va2luZ0Zvcm0nLFxuXHRcdFx0XHRmdW5jdGlvbigpIHtcblx0XHRcdFx0XHRpZiAoIGxhc3RfdHJpZ2dlciAmJiBkb2N1bWVudC5jb250YWlucyggbGFzdF90cmlnZ2VyICkgKSB7XG5cdFx0XHRcdFx0XHRsYXN0X3RyaWdnZXIuZm9jdXMoKTtcblx0XHRcdFx0XHR9XG5cdFx0XHRcdFx0bGFzdF90cmlnZ2VyID0gbnVsbDtcblx0XHRcdFx0fVxuXHRcdFx0KTtcblxuXHRcdCRtb2RhbC53cGJjX215X21vZGFsKCAnc2hvdycgKTtcblx0XHR3aW5kb3cuc2V0VGltZW91dChcblx0XHRcdGZ1bmN0aW9uKCkge1xuXHRcdFx0XHQkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtcHVibGlzaC1ib29raW5nLWZvcm0tbW9kZT1cImVkaXRcIl0nICkudHJpZ2dlciggJ2ZvY3VzJyApO1xuXHRcdFx0fSxcblx0XHRcdDBcblx0XHQpO1xuXHR9XG5cblx0JCggZG9jdW1lbnQgKS5vbiggJ2NsaWNrJywgJ1tkYXRhLXdwYmMtcHVibGlzaC1ib29raW5nLWZvcm0tbW9kZV0nLCBmdW5jdGlvbigpIHtcblx0XHRvcGVuX21vZGUoICQoIHRoaXMgKS5hdHRyKCAnZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLW1vZGUnICkgfHwgJycgKTtcblx0fSApO1xuXHQkKCBkb2N1bWVudCApLm9uKCAnY2xpY2snLCAnW2RhdGEtd3BiYy1wdWJsaXNoLWJvb2tpbmctZm9ybS1zdWJtaXRdJywgZnVuY3Rpb24oKSB7XG5cdFx0c3VibWl0X3B1Ymxpc2goICQoIHRoaXMgKS5hdHRyKCAnZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLXN1Ym1pdCcgKSB8fCAnJyApO1xuXHR9ICk7XG5cdCQoIGRvY3VtZW50ICkub24oICdjbGljaycsICdbZGF0YS13cGJjLXB1Ymxpc2gtYm9va2luZy1mb3JtLWJhY2tdJywgZnVuY3Rpb24oKSB7XG5cdFx0Z29fYmFjaygpO1xuXHR9ICk7XG5cblx0d2luZG93LndwYmNfcHVibGlzaF9ib29raW5nX2Zvcm1fX29wZW4gPSBvcGVuX21vZGFsO1xufSggalF1ZXJ5LCB3aW5kb3csIGRvY3VtZW50ICkgKTtcbiJdLCJtYXBwaW5ncyI6Ijs7QUFBQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDRSxXQUFVQSxDQUFDLEVBQUVDLE1BQU0sRUFBRUMsUUFBUSxFQUFHO0VBQ2pDLFlBQVk7O0VBRVosSUFBSUMsWUFBWSxHQUFHLElBQUk7RUFDdkIsSUFBSUMsYUFBYSxHQUFHLElBQUk7O0VBRXhCO0FBQ0Q7QUFDQTtBQUNBO0FBQ0E7RUFDQyxTQUFTQyxVQUFVQSxDQUFBLEVBQUc7SUFDckIsT0FBT0osTUFBTSxDQUFDSyw4QkFBOEIsSUFBSSxDQUFDLENBQUM7RUFDbkQ7O0VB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Q0FBQ08sR0FBRyxDQUFFZixhQUFhLENBQUVDLGFBQWMsQ0FBRSxDQUFDO0lBQ2pHSyxNQUFNLENBQUNFLElBQUksQ0FBRSw0Q0FBNkMsQ0FBQyxDQUFDTyxHQUFHLENBQUV2QixNQUFNLENBQUVTLGFBQWEsSUFBSSxFQUFHLENBQUUsQ0FBQztJQUVoR0ssTUFBTSxDQUFDOEUsR0FBRyxDQUFFLGlGQUFrRixDQUFDLENBQzdGQyxHQUFHLENBQ0gsaUZBQWlGLEVBQ2pGLFlBQVc7TUFDVixJQUFLbkcsWUFBWSxJQUFJRCxRQUFRLENBQUNpRyxRQUFRLENBQUVoRyxZQUFhLENBQUMsRUFBRztRQUN4REEsWUFBWSxDQUFDb0csS0FBSyxDQUFDLENBQUM7TUFDckI7TUFDQXBHLFlBQVksR0FBRyxJQUFJO0lBQ3BCLENBQ0QsQ0FBQztJQUVGb0IsTUFBTSxDQUFDMEUsYUFBYSxDQUFFLE1BQU8sQ0FBQztJQUM5QmhHLE1BQU0sQ0FBQ3VHLFVBQVUsQ0FDaEIsWUFBVztNQUNWakYsTUFBTSxDQUFDRSxJQUFJLENBQUUsOENBQStDLENBQUMsQ0FBQ2dELE9BQU8sQ0FBRSxPQUFRLENBQUM7SUFDakYsQ0FBQyxFQUNELENBQ0QsQ0FBQztFQUNGO0VBRUF6RSxDQUFDLENBQUVFLFFBQVMsQ0FBQyxDQUFDdUcsRUFBRSxDQUFFLE9BQU8sRUFBRSx1Q0FBdUMsRUFBRSxZQUFXO0lBQzlFekIsU0FBUyxDQUFFaEYsQ0FBQyxDQUFFLElBQUssQ0FBQyxDQUFDNkIsSUFBSSxDQUFFLHFDQUFzQyxDQUFDLElBQUksRUFBRyxDQUFDO0VBQzNFLENBQUUsQ0FBQztFQUNIN0IsQ0FBQyxDQUFFRSxRQUFTLENBQUMsQ0FBQ3VHLEVBQUUsQ0FBRSxPQUFPLEVBQUUseUNBQXlDLEVBQUUsWUFBVztJQUNoRm5CLGNBQWMsQ0FBRXRGLENBQUMsQ0FBRSxJQUFLLENBQUMsQ0FBQzZCLElBQUksQ0FBRSx1Q0FBd0MsQ0FBQyxJQUFJLEVBQUcsQ0FBQztFQUNsRixDQUFFLENBQUM7RUFDSDdCLENBQUMsQ0FBRUUsUUFBUyxDQUFDLENBQUN1RyxFQUFFLENBQUUsT0FBTyxFQUFFLHVDQUF1QyxFQUFFLFlBQVc7SUFDOUVwQixPQUFPLENBQUMsQ0FBQztFQUNWLENBQUUsQ0FBQztFQUVIcEYsTUFBTSxDQUFDeUcsK0JBQStCLEdBQUdWLFVBQVU7QUFDcEQsQ0FBQyxFQUFFVyxNQUFNLEVBQUUxRyxNQUFNLEVBQUVDLFFBQVMsQ0FBQyIsImlnbm9yZUxpc3QiOltdfQ==
