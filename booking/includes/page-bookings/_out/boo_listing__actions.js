"use strict";

/**
 * Booking Actions in Booking Listing.
 *
 * @version     1.0
 * @package     Booking Calendar
 * @author      wpdevelop
 *
 * @web-site    https://wpbookingcalendar.com/
 * @email       info@wpbookingcalendar.com
 * @modified    2025-04-08
 */

/**
 * Check if we can open modal.
 *
 * @param html_id      ID of modal window, e.g.: '#wpbc_modal__payment_status_edit__section'
 *
 * @returns {boolean}
 */
function wpbc_is_modal_accessible(html_id) {
  if ('function' !== typeof jQuery(html_id).wpbc_my_modal) {
    alert('Warning! wpbc_my_modal module has not found. Please, recheck about any conflicts by deactivating other plugins.');
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------------------------------------------------
// == Actions, while cliking on option dropdown ==
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Open Add/Edit Booking modal from Booking Listing row values.
 *
 * @param {string|number} booking_id Booking ID.
 * @param {string|number} resource_id Resource ID.
 * @param {string} booking_hash Booking hash.
 * @param {string} booking_form Custom booking form name.
 * @returns {boolean|undefined}
 */
function wpbc_boo_listing__click__add_booking_modal_from_row(booking_id, resource_id, booking_hash, booking_form) {
  if (!booking_hash) {
    return false;
  }
  return wpbc_boo_listing__click__add_booking_modal({
    mode: 'edit',
    booking_id: booking_id || '',
    resource_id: resource_id || '',
    booking_hash: booking_hash || '',
    booking_form: booking_form || ''
  });
}

/**
 * Insert AJAX-rendered Add/Edit Booking HTML and run its inline lifecycle scripts once.
 *
 * @param {Object} $body Modal body jQuery object.
 * @param {string} html Rendered component HTML.
 */
function wpbc_boo_listing__set_add_booking_modal_body_html($body, html) {
  var $html = jQuery('<div />').append(jQuery.parseHTML(html || '', document, true));
  var $scripts = $html.find('script').remove();
  $body.html($html.contents());
  $scripts.each(function () {
    var type = (jQuery(this).attr('type') || '').toLowerCase();
    var src = jQuery(this).attr('src');
    var code = this.text || this.textContent || this.innerHTML || '';
    if (type && !/^(text|application)\/(x-)?javascript$/.test(type)) {
      return;
    }
    if (src) {
      jQuery.ajax({
        url: src,
        dataType: 'script',
        cache: true,
        async: false
      });
      return;
    }
    if (code) {
      jQuery.globalEval(code);
    }
  });
}

/**
 * Get modal loading spinner HTML.
 *
 * @returns {string}
 */
function wpbc_boo_listing__get_add_booking_modal_loading_html() {
  return '<div class="wpbc_spins_loading_container">' + '<div class="wpbc_booking_form_spin_loader">' + '<div class="wpbc_spins_loader_wrapper">' + '<div class="wpbc_spin_loader_one_new"></div>' + '</div>' + '</div>' + '<span>Loading...</span>' + '</div>';
}

/**
 * Normalize time option values for comparison.
 *
 * @param {string} value Time or time-range value.
 * @returns {string}
 */
function wpbc_boo_listing__normalize_time_value(value) {
  return String(value || '').replace(/\s+/g, '').toLowerCase();
}
function wpbc_boo_listing__trim_text(value) {
  return String(value || '').replace(/^\s+|\s+$/g, '');
}

/**
 * Parse "HH:MM - HH:MM" selected time into start/end values.
 *
 * @param {string} selected_time Time range.
 * @returns {{start_time:string,end_time:string}}
 */
function wpbc_boo_listing__parse_selected_time_range(selected_time) {
  var time_parts = String(selected_time || '').split(' - ');
  return {
    start_time: wpbc_boo_listing__trim_text(time_parts[0]),
    end_time: wpbc_boo_listing__trim_text(time_parts[1])
  };
}
function wpbc_boo_listing__parse_selected_dates(selected_dates) {
  var dates = [];
  var seen = {};
  if (Array.isArray(selected_dates)) {
    dates = selected_dates;
  } else {
    dates = String(selected_dates || '').split(',');
  }
  dates = jQuery.map(dates, function (date) {
    date = wpbc_boo_listing__trim_text(date);
    if (!date || seen[date]) {
      return null;
    }
    seen[date] = true;
    return date;
  });
  return dates;
}
function wpbc_boo_listing__set_modal_days_select_mode_override(resource_id, is_forced) {
  var $modal = jQuery('#wpbc_modal__add_booking__section');
  var originalValue;
  if (!is_forced || !resource_id || 'undefined' === typeof _wpbc || 'function' !== typeof _wpbc.calendar__get_param_value || 'function' !== typeof _wpbc.calendar__set_param_value) {
    return;
  }
  if ('undefined' === typeof $modal.attr('data-wpbc-add-booking-original-days-select-mode')) {
    originalValue = _wpbc.calendar__get_param_value(resource_id, 'days_select_mode');
    $modal.attr('data-wpbc-add-booking-original-days-select-mode', String(originalValue || ''));
    $modal.attr('data-wpbc-add-booking-original-days-select-resource-id', String(resource_id));
  }
  $modal.off('hidden.wpbc.modal.wpbc_add_booking_days_select_mode hidden.bs.modal.wpbc_add_booking_days_select_mode').on('hidden.wpbc.modal.wpbc_add_booking_days_select_mode hidden.bs.modal.wpbc_add_booking_days_select_mode', function () {
    var restoreResourceId = parseInt($modal.attr('data-wpbc-add-booking-original-days-select-resource-id') || 0, 10);
    var restoreValue = $modal.attr('data-wpbc-add-booking-original-days-select-mode');
    if (restoreResourceId && 'undefined' !== typeof restoreValue && 'undefined' !== typeof _wpbc && 'function' === typeof _wpbc.calendar__set_param_value) {
      _wpbc.calendar__set_param_value(restoreResourceId, 'days_select_mode', restoreValue || '');
    }
    $modal.removeAttr('data-wpbc-add-booking-original-days-select-mode').removeAttr('data-wpbc-add-booking-original-days-select-resource-id');
  });
}
function wpbc_boo_listing__ymd_to_ddmmyyyy(ymd_date) {
  var dateParts = String(ymd_date || '').split('-');
  if (3 !== dateParts.length) {
    return '';
  }
  return dateParts[2] + '.' + dateParts[1] + '.' + dateParts[0];
}
function wpbc_boo_listing__sync_selected_dates_to_booking_form(resource_id, selected_dates) {
  var formatted_dates = jQuery.map(selected_dates, function (date) {
    return wpbc_boo_listing__ymd_to_ddmmyyyy(date);
  });
  var dateValue = formatted_dates.join(', ');
  jQuery('#date_booking' + resource_id).val(dateValue);
  if ('function' === typeof wpbc_disable_time_fields_in_booking_form) {
    wpbc_disable_time_fields_in_booking_form(resource_id);
  }
  jQuery('.booking_form_div').trigger('date_selected', [resource_id, dateValue, selected_dates]);
}
function wpbc_boo_listing__auto_select_dates_in_calendar(resource_id, selected_dates, is_force_multiple) {
  var attempts = 0;
  var maxAttempts = 10;
  var eventName = 'wpbc_calendar_ajx__loaded_data.wpbc_add_booking_modal_date';
  var applySelection;
  if (!selected_dates.length || 'function' !== typeof wpbc_auto_select_dates_in_calendar) {
    return;
  }
  applySelection = function () {
    var selectedCount;
    attempts++;
    if (is_force_multiple && 'undefined' !== typeof _wpbc && 'function' === typeof _wpbc.calendar__get_param_value && 'multiple' !== _wpbc.calendar__get_param_value(resource_id, 'days_select_mode')) {
      wpbc_boo_listing__set_modal_days_select_mode_override(resource_id, true);
      if ('function' === typeof _wpbc.calendar__set_param_value) {
        _wpbc.calendar__set_param_value(resource_id, 'days_select_mode', 'multiple');
      }
    }
    selectedCount = wpbc_auto_select_dates_in_calendar(resource_id, selected_dates);
    if (selectedCount >= selected_dates.length) {
      wpbc_boo_listing__sync_selected_dates_to_booking_form(resource_id, selected_dates);
      jQuery('body').off(eventName);
      return true;
    }
    return false;
  };
  jQuery('body').off(eventName).on(eventName, function (event, loaded_resource_id) {
    if (parseInt(loaded_resource_id, 10) === resource_id) {
      applySelection();
    }
  });
  window.setTimeout(function retrySelection() {
    if (applySelection()) {
      return;
    }
    if (attempts < maxAttempts) {
      window.setTimeout(retrySelection, 300);
    }
  }, 300);
}
function wpbc_boo_listing__should_force_recurrent_time(data, selected_dates) {
  return data && (selected_dates || []).length > 1 && !!parseInt(data.time_override_enabled || 0, 10) && 'times_availability' === String(data.time_override_source || '');
}
function wpbc_boo_listing__set_modal_recurrent_time_override(resource_id, is_forced) {
  var $modal = jQuery('#wpbc_modal__add_booking__section');
  var originalValue;
  $modal.attr('data-wpbc-add-booking-force-recurrent-time', is_forced ? '1' : '0');
  if (!is_forced || !resource_id || 'undefined' === typeof _wpbc || 'function' !== typeof _wpbc.calendar__get_param_value || 'function' !== typeof _wpbc.calendar__set_param_value) {
    return;
  }
  if ('undefined' === typeof $modal.attr('data-wpbc-add-booking-original-recurrent-time')) {
    originalValue = _wpbc.calendar__get_param_value(resource_id, 'booking_recurrent_time');
    $modal.attr('data-wpbc-add-booking-original-recurrent-time', String(originalValue || ''));
    $modal.attr('data-wpbc-add-booking-original-recurrent-resource-id', String(resource_id));
  }
  _wpbc.calendar__set_param_value(resource_id, 'booking_recurrent_time', 'On');
  $modal.off('hidden.wpbc.modal.wpbc_add_booking_recurrent_time hidden.bs.modal.wpbc_add_booking_recurrent_time').on('hidden.wpbc.modal.wpbc_add_booking_recurrent_time hidden.bs.modal.wpbc_add_booking_recurrent_time', function () {
    var restoreResourceId = parseInt($modal.attr('data-wpbc-add-booking-original-recurrent-resource-id') || 0, 10);
    var restoreValue = $modal.attr('data-wpbc-add-booking-original-recurrent-time');
    if (restoreResourceId && 'undefined' !== typeof restoreValue && 'undefined' !== typeof _wpbc && 'function' === typeof _wpbc.calendar__set_param_value) {
      _wpbc.calendar__set_param_value(restoreResourceId, 'booking_recurrent_time', restoreValue || 'Off');
    }
    $modal.removeAttr('data-wpbc-add-booking-original-recurrent-time').removeAttr('data-wpbc-add-booking-original-recurrent-resource-id').attr('data-wpbc-add-booking-force-recurrent-time', '0');
  });
}

/**
 * Get booking form time fields that can conflict with a timeline override.
 *
 * @param {Object} $form Booking form jQuery object.
 * @param {number} resource_id Booking resource ID.
 * @returns {Object} jQuery collection.
 */
function wpbc_boo_listing__get_add_booking_modal_time_fields($form, resource_id) {
  var selector = ['select[name="rangetime' + resource_id + '"]', 'select[name="rangetime' + resource_id + '[]"]', 'select[name="starttime' + resource_id + '"]', 'select[name="starttime' + resource_id + '[]"]', 'select[name="endtime' + resource_id + '"]', 'select[name="endtime' + resource_id + '[]"]', 'select[name="durationtime' + resource_id + '"]', 'select[name="durationtime' + resource_id + '[]"]', 'input[name="starttime' + resource_id + '"]', 'input[name="endtime' + resource_id + '"]'].join(', ');
  return $form.find(selector).filter(function () {
    var $field = jQuery(this);
    if ($field.closest('.wpbc_add_booking_modal__selected_time_fields').length) {
      return false;
    }
    if ('input' === this.tagName.toLowerCase() && 'hidden' === String($field.attr('type') || '').toLowerCase()) {
      return false;
    }
    return true;
  });
}

/**
 * Select matching option in a time select without forcing disabled choices.
 *
 * @param {Object} $select Select element.
 * @param {Array} expected_values Acceptable values.
 * @returns {boolean}
 */
function wpbc_boo_listing__select_time_option($select, expected_values) {
  var did_select = false;
  var normalized_expected = [];
  jQuery.each(expected_values, function (index, value) {
    normalized_expected.push(wpbc_boo_listing__normalize_time_value(value));
  });
  $select.find('option').each(function () {
    var $option = jQuery(this);
    var option_value = wpbc_boo_listing__normalize_time_value($option.val());
    if (-1 === jQuery.inArray(option_value, normalized_expected) || $option.prop('disabled')) {
      return true;
    }
    if ($select.prop('multiple')) {
      $option.prop('selected', true);
    } else {
      $select.val($option.val());
    }
    $select.trigger('change');
    did_select = true;
    return false;
  });
  return did_select;
}

/**
 * Check whether the rendered booking form already has user-facing time fields.
 *
 * @param {Object} $form Booking form jQuery object.
 * @param {number} resource_id Booking resource ID.
 * @returns {boolean}
 */
function wpbc_boo_listing__has_add_booking_modal_time_fields($form, resource_id) {
  return wpbc_boo_listing__get_add_booking_modal_time_fields($form, resource_id).length > 0;
}

/**
 * Add visible read-only start/end time fields when the selected booking form has no time controls.
 *
 * @param {Object} $form Booking form jQuery object.
 * @param {number} resource_id Booking resource ID.
 * @param {string} start_time Start time in 24h format.
 * @param {string} end_time End time in 24h format.
 * @returns {boolean}
 */
function wpbc_boo_listing__ensure_add_booking_modal_selected_time_fields($form, resource_id, start_time, end_time) {
  var $wrap = $form.find('.wpbc_add_booking_modal__selected_time_fields');
  var html;
  var $insert_before;
  if (!start_time || !end_time) {
    return false;
  }
  if (!$wrap.length) {
    html = '<div class="wpbc_add_booking_modal__selected_time_fields" style="margin:12px 0;padding:12px;border:1px solid #dcdcde;background:#f6f7f7;border-radius:4px;">' + '<div style="font-weight:600;margin-bottom:8px;">Selected timeline interval</div>' + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">' + '<label style="display:flex;flex-direction:column;gap:4px;min-width:120px;">' + '<span>Start time</span>' + '<input type="text" class="wpbc_ui_control wpbc_ui_text" name="starttime' + resource_id + '" value="" readonly="readonly" />' + '</label>' + '<label style="display:flex;flex-direction:column;gap:4px;min-width:120px;">' + '<span>End time</span>' + '<input type="text" class="wpbc_ui_control wpbc_ui_text" name="endtime' + resource_id + '" value="" readonly="readonly" />' + '</label>' + '</div>' + '</div>';
    $wrap = jQuery(html);
    $insert_before = $form.find('#bk_type' + resource_id).first();
    if ($insert_before.length) {
      $insert_before.before($wrap);
    } else {
      $form.find('#booking_form_div' + resource_id).append($wrap);
    }
  }
  $wrap.find('input[name="starttime' + resource_id + '"]').val(start_time).trigger('input').trigger('change');
  $wrap.find('input[name="endtime' + resource_id + '"]').val(end_time).trigger('input').trigger('change');
  return true;
}

/**
 * Add/update the explicit timeline interval override panel.
 *
 * @param {Object} $form Booking form jQuery object.
 * @param {number} resource_id Booking resource ID.
 * @param {Object} data Modal context.
 * @returns {boolean}
 */
function wpbc_boo_listing__ensure_add_booking_modal_time_override_panel($form, resource_id, data) {
  var selected_time = data && data.selected_time ? data.selected_time : '';
  var parsed_time = wpbc_boo_listing__parse_selected_time_range(selected_time);
  var start_time = data && data.time_override_start ? data.time_override_start : parsed_time.start_time;
  var end_time = data && data.time_override_end ? data.time_override_end : parsed_time.end_time;
  var $modal = jQuery('#wpbc_modal__add_booking__section');
  var $footer_slot = $modal.find('[data-wpbc-add-booking-time-override-footer]').first();
  var toggle_id = 'wpbc_modal__add_booking__time_override_enabled';
  var $wrap = $modal.find('[data-wpbc-add-booking-time-override-panel]').first();
  var html;
  if (!start_time || !end_time) {
    return false;
  }
  if (!$wrap.length) {
    html = '<div class="wpbc_add_booking_modal__selected_time_fields wpbc_add_booking_modal__time_override" data-wpbc-add-booking-time-override-panel="1">' + '<span class="wpbc_ui__toggle wpbc_add_booking_modal__time_override_toggle">' + '<input type="checkbox" id="' + toggle_id + '" value="1" class="wpbc_ui_checkbox" data-wpbc-add-booking-time-override-enabled="1" data-wpbc-booking-submit-ignore="1" checked="checked" autocomplete="off" />' + '<label class="wpbc_ui__toggle_icon tooltip_top" for="' + toggle_id + '" data-original-title="Use selected timeline interval"></label>' + '<label for="' + toggle_id + '" class="wpbc_ui_control_label wpbc_ui__toggle_label">Use selected timeline interval</label>' + '<i class="wpbc_help_tooltip"></i>' + '</span>' + '<div class="wpbc_add_booking_modal__time_override_fields">' + '<label><span>Start time</span><input type="text" class="wpbc_ui_control wpbc_ui_text" name="starttime' + resource_id + '" value="" readonly="readonly" data-wpbc-add-booking-time-override-field="start" /></label>' + '<label><span>End time</span><input type="text" class="wpbc_ui_control wpbc_ui_text" name="endtime' + resource_id + '" value="" readonly="readonly" data-wpbc-add-booking-time-override-field="end" /></label>' + '</div>' + '<div class="wpbc_add_booking_modal__time_override_note">Form time fields are ignored while enabled.</div>' + '</div>';
    $wrap = jQuery(html);
    if ($footer_slot.length) {
      $footer_slot.html($wrap);
    } else {
      $modal.find('.modal-footer').prepend($wrap);
    }
  }
  $wrap.attr('data-wpbc-add-booking-time-override-source', data && data.time_override_source ? data.time_override_source : '');
  $wrap.find('[data-wpbc-add-booking-time-override-field="start"]').attr('name', 'starttime' + resource_id).val(start_time).trigger('input').trigger('change');
  $wrap.find('[data-wpbc-add-booking-time-override-field="end"]').attr('name', 'endtime' + resource_id).val(end_time).trigger('input').trigger('change');
  $wrap.find('[data-wpbc-add-booking-time-override-enabled]').prop('checked', !data || '0' !== String(data.time_override_enabled || '1'));
  wpbc_boo_listing__apply_add_booking_modal_time_override_state($form, resource_id);
  return true;
}

/**
 * Enable/disable the timeline interval override and mark conflicting form fields.
 *
 * @param {Object} $form Booking form jQuery object.
 * @param {number} resource_id Booking resource ID.
 * @returns {boolean}
 */
function wpbc_boo_listing__apply_add_booking_modal_time_override_state($form, resource_id) {
  var $modal = jQuery('#wpbc_modal__add_booking__section');
  var $wrap = $modal.find('[data-wpbc-add-booking-time-override-panel]').first();
  var $enabled = $wrap.find('[data-wpbc-add-booking-time-override-enabled]').first();
  var is_enabled = $enabled.length ? $enabled.is(':checked') : false;
  var $override_fields = $wrap.find('[data-wpbc-add-booking-time-override-field]');
  var $form_time_fields = wpbc_boo_listing__get_add_booking_modal_time_fields($form, resource_id);
  if (!$wrap.length) {
    return false;
  }
  $wrap.toggleClass('is-enabled', is_enabled);
  $override_fields.attr('data-wpbc-booking-submit-ignore', is_enabled ? '0' : '1');
  $form_time_fields.each(function () {
    var $field = jQuery(this);
    if (is_enabled) {
      if ('undefined' === typeof $field.attr('data-wpbc-add-booking-time-override-original-disabled')) {
        $field.attr('data-wpbc-add-booking-time-override-original-disabled', $field.prop('disabled') ? '1' : '0');
      }
      $field.attr('data-wpbc-booking-submit-ignore', '1').prop('disabled', true).addClass('wpbc_add_booking_modal__time_field_overridden');
    } else {
      $field.removeAttr('data-wpbc-booking-submit-ignore').prop('disabled', '1' === $field.attr('data-wpbc-add-booking-time-override-original-disabled')).removeAttr('data-wpbc-add-booking-time-override-original-disabled').removeClass('wpbc_add_booking_modal__time_field_overridden');
    }
  });
  return is_enabled;
}

/**
 * Apply a preselected time range to the rendered Add Booking form.
 *
 * @param {number} resource_id Booking resource ID.
 * @param {string} selected_time Time range, e.g. "09:00 - 11:00".
 * @returns {boolean}
 */
function wpbc_boo_listing__apply_add_booking_modal_selected_time(resource_id, selected_time) {
  var $form = jQuery('#booking_form' + resource_id);
  var time_parts;
  var start_time;
  var end_time;
  var did_select = false;
  var has_time_fields;
  if (!$form.length || !selected_time) {
    return false;
  }
  time_parts = wpbc_boo_listing__parse_selected_time_range(selected_time);
  start_time = time_parts.start_time;
  end_time = time_parts.end_time;
  has_time_fields = wpbc_boo_listing__has_add_booking_modal_time_fields($form, resource_id);
  if (!has_time_fields) {
    return wpbc_boo_listing__ensure_add_booking_modal_selected_time_fields($form, resource_id, start_time, end_time);
  }
  $form.find('select[name="rangetime' + resource_id + '"], select[name="rangetime' + resource_id + '[]"]').each(function () {
    did_select = wpbc_boo_listing__select_time_option(jQuery(this), [selected_time]) || did_select;
  });
  if (start_time) {
    $form.find('select[name="starttime' + resource_id + '"], select[name="starttime' + resource_id + '[]"]').each(function () {
      did_select = wpbc_boo_listing__select_time_option(jQuery(this), [start_time]) || did_select;
    });
    if ($form.find('input[name="starttime' + resource_id + '"]').not('[type="hidden"]').val(start_time).trigger('input').trigger('change').length) {
      did_select = true;
    }
  }
  if (end_time) {
    $form.find('select[name="endtime' + resource_id + '"], select[name="endtime' + resource_id + '[]"]').each(function () {
      did_select = wpbc_boo_listing__select_time_option(jQuery(this), [end_time]) || did_select;
    });
    if ($form.find('input[name="endtime' + resource_id + '"]').not('[type="hidden"]').val(end_time).trigger('input').trigger('change').length) {
      did_select = true;
    }
  }
  return did_select;
}

/**
 * Apply Add Booking modal date/time context after AJAX-rendered form lifecycle scripts run.
 *
 * @param {Object} data AJAX response data.
 */
function wpbc_boo_listing__preload_add_booking_modal_selection(data) {
  data = data || {};
  var resource_id = parseInt(data.resource_id, 10);
  var selected_date = data.selected_date || '';
  var selected_dates = wpbc_boo_listing__parse_selected_dates(data.selected_dates || selected_date);
  var selected_time = data.selected_time || '';
  var selected_dates_without_calendar = data.selected_dates_without_calendar || '';
  var is_time_override = !!parseInt(data.time_override_enabled || 0, 10);
  var is_force_recurrent_time = wpbc_boo_listing__should_force_recurrent_time(data, selected_dates);
  var apply_time;
  if (!resource_id) {
    return;
  }
  wpbc_boo_listing__set_modal_recurrent_time_override(resource_id, is_force_recurrent_time);
  if (!is_time_override) {
    jQuery('#wpbc_modal__add_booking__section').find('[data-wpbc-add-booking-time-override-panel]').remove();
  }
  if (selected_dates.length && !selected_dates_without_calendar) {
    wpbc_boo_listing__auto_select_dates_in_calendar(resource_id, selected_dates, is_force_recurrent_time);
  }
  if (!selected_time) {
    return;
  }
  apply_time = function () {
    var is_calendar_data_loaded = !selected_date || 'undefined' === typeof _wpbc || 'function' !== typeof _wpbc.bookings_in_calendar__get_for_date || false !== _wpbc.bookings_in_calendar__get_for_date(resource_id, selected_date);
    if (is_calendar_data_loaded && 'function' === typeof wpbc_disable_time_fields_in_booking_form) {
      wpbc_disable_time_fields_in_booking_form(resource_id);
    }
    if (is_time_override) {
      wpbc_boo_listing__ensure_add_booking_modal_time_override_panel(jQuery('#booking_form' + resource_id), resource_id, data);
      return;
    }
    wpbc_boo_listing__apply_add_booking_modal_selected_time(resource_id, selected_time);
  };
  jQuery('.booking_form_div').off('wpbc_hook_timeslots_disabled.wpbc_add_booking_modal_time').one('wpbc_hook_timeslots_disabled.wpbc_add_booking_modal_time', function (event, loaded_resource_id) {
    if (parseInt(loaded_resource_id, 10) === resource_id) {
      window.setTimeout(apply_time, 0);
    }
  });
  jQuery('body').off('wpbc_calendar_ajx__loaded_data.wpbc_add_booking_modal_time').one('wpbc_calendar_ajx__loaded_data.wpbc_add_booking_modal_time', function (event, loaded_resource_id) {
    if (parseInt(loaded_resource_id, 10) === resource_id) {
      window.setTimeout(apply_time, 80);
    }
  });
  window.setTimeout(apply_time, 350);
  window.setTimeout(apply_time, 1000);
}

/**
 * Refresh modal footer controls after Add/Edit Booking context changes.
 *
 * @param {Object} $modal Modal jQuery object.
 * @param {Object} data AJAX response data.
 * @param {string} mode Current modal mode.
 */
function wpbc_boo_listing__sync_add_booking_modal_controls($modal, data, mode) {
  data = data || {};
  $modal.attr('data-wpbc-add-booking-mode', mode || data.mode || 'add');
  var $resource_control = $modal.find('.wpbc_modal__add_booking__resource_control');
  var $resource_select = $modal.find('#wpbc_modal__add_booking__resource_id');
  var $form_select = $modal.find('#wpbc_modal__add_booking__booking_form');
  var $form_edit_link = $modal.find('.wpbc_modal__add_booking__edit_form_link');
  var $allow_past_control = $modal.find('.wpbc_modal__add_booking__allow_past_control');
  var $allow_past_toggle = $modal.find('[data-wpbc-add-booking-allow-past]').first();
  var $appointment_entry = $modal.find('[data-wpbc-add-appointment-entry]');
  var current_mode = mode || data.mode || 'add';
  if ('edit' === current_mode) {
    $resource_control.hide();
    $allow_past_control.hide();
  } else {
    $resource_control.show();
    $allow_past_control.show();
  }
  $appointment_entry.toggle('add' === current_mode);
  if (data.resource_id && $resource_select.length) {
    $resource_select.val(String(data.resource_id));
  }
  if ($form_select.length) {
    var booking_form = data.booking_form || 'standard';
    if (booking_form && !$form_select.find('option').filter(function () {
      return jQuery(this).val() === booking_form;
    }).length) {
      $form_select.append(jQuery('<option />').val(booking_form).text(booking_form));
    }
    $form_select.val(booking_form);
  }
  if ($form_edit_link.length) {
    wpbc_boo_listing__sync_add_booking_modal_form_edit_link($modal);
  }
  if ($allow_past_toggle.length) {
    $allow_past_toggle.prop('checked', !!parseInt(data.allow_past || 0, 10));
  }
}

/**
 * Sync Forms Builder edit link with selected custom booking form.
 *
 * @param {Object} $modal Modal jQuery object.
 */
function wpbc_boo_listing__sync_add_booking_modal_form_edit_link($modal) {
  var $form_select = $modal.find('#wpbc_modal__add_booking__booking_form');
  var $form_edit_link = $modal.find('.wpbc_modal__add_booking__edit_form_link');
  if (!$form_select.length || !$form_edit_link.length) {
    return;
  }
  var form_name = $form_select.val() || 'standard';
  var base_url = $form_edit_link.attr('data-wpbc-add-booking-form-builder-url') || $form_edit_link.attr('href') || '';
  if (!base_url) {
    return;
  }
  var separator = -1 === base_url.indexOf('?') ? '?' : '&';
  $form_edit_link.attr('href', base_url + separator + 'form_name=' + encodeURIComponent(form_name));
}

/**
 * Init modal footer controls.
 */
function wpbc_boo_listing__init_add_booking_modal_controls() {
  jQuery(document).off('change.wpbc_add_booking_modal', '#wpbc_modal__add_booking__resource_id, #wpbc_modal__add_booking__booking_form, #wpbc_modal__add_booking__allow_past').on('change.wpbc_add_booking_modal', '#wpbc_modal__add_booking__resource_id, #wpbc_modal__add_booking__booking_form, #wpbc_modal__add_booking__allow_past', function () {
    var $modal = jQuery('#wpbc_modal__add_booking__section');
    var mode = $modal.attr('data-wpbc-add-booking-mode') || 'add';
    var changed_id = jQuery(this).attr('id') || '';
    var booking_form = $modal.find('#wpbc_modal__add_booking__booking_form').val() || '';
    if ('wpbc_modal__add_booking__resource_id' === changed_id) {
      booking_form = '';
    }
    wpbc_boo_listing__click__add_booking_modal({
      mode: mode,
      booking_id: $modal.attr('data-wpbc-add-booking-id') || '',
      resource_id: $modal.find('#wpbc_modal__add_booking__resource_id').val() || '',
      booking_hash: $modal.attr('data-wpbc-add-booking-hash') || '',
      booking_form: booking_form,
      allow_past: $modal.find('[data-wpbc-add-booking-allow-past]').first().is(':checked') ? 1 : 0,
      selected_dates_without_calendar: $modal.attr('data-wpbc-add-booking-selected-dates-without-calendar') || '',
      selected_dates: $modal.attr('data-wpbc-add-booking-selected-dates') || '',
      selected_date: $modal.attr('data-wpbc-add-booking-selected-date') || '',
      selected_time: $modal.attr('data-wpbc-add-booking-selected-time') || '',
      time_override_enabled: $modal.find('[data-wpbc-add-booking-time-override-enabled]').first().length ? $modal.find('[data-wpbc-add-booking-time-override-enabled]').first().is(':checked') ? 1 : 0 : $modal.attr('data-wpbc-add-booking-time-override-enabled') || 0,
      time_override_source: $modal.attr('data-wpbc-add-booking-time-override-source') || '',
      time_override_start: $modal.attr('data-wpbc-add-booking-time-override-start') || '',
      time_override_end: $modal.attr('data-wpbc-add-booking-time-override-end') || ''
    });
  });
  jQuery(document).off('change.wpbc_add_booking_modal_time_override', '[data-wpbc-add-booking-time-override-enabled]').on('change.wpbc_add_booking_modal_time_override', '[data-wpbc-add-booking-time-override-enabled]', function () {
    var $modal = jQuery('#wpbc_modal__add_booking__section');
    var resource_id = parseInt($modal.attr('data-wpbc-add-booking-resource-id') || 0, 10);
    var $form = jQuery('#booking_form' + resource_id);
    if (resource_id && $form.length) {
      wpbc_boo_listing__apply_add_booking_modal_time_override_state($form, resource_id);
      $modal.attr('data-wpbc-add-booking-time-override-enabled', jQuery(this).is(':checked') ? '1' : '0');
    }
  });
}
jQuery(document).ready(function () {
  wpbc_boo_listing__init_add_booking_modal_controls();
});

/**
 * Prepare selected timeline interval before Add Booking modal submit.
 *
 * @param {number} resource_id Booking resource ID.
 * @returns {boolean}
 */
function wpbc_boo_listing__prepare_add_booking_modal_time_override(resource_id) {
  var $modal = jQuery('#wpbc_modal__add_booking__section');
  var $form = jQuery('#booking_form' + resource_id);
  var $wrap = $modal.find('[data-wpbc-add-booking-time-override-panel]').first();
  var $enabled = $wrap.find('[data-wpbc-add-booking-time-override-enabled]').first();
  var $start;
  var $end;
  if (!$modal.is(':visible') || !$wrap.length || !$enabled.is(':checked')) {
    return true;
  }
  wpbc_boo_listing__apply_add_booking_modal_time_override_state($form, resource_id);
  $start = $wrap.find('[data-wpbc-add-booking-time-override-field="start"]').first();
  $end = $wrap.find('[data-wpbc-add-booking-time-override-field="end"]').first();
  if (!$start.val() || !$end.val()) {
    if ('function' === typeof wpbc_front_end__show_message__warning) {
      wpbc_front_end__show_message__warning($wrap.get(0), 'Selected timeline interval is not complete.');
    }
    return false;
  }
  $modal.attr('data-wpbc-add-booking-time-override-enabled', '1').attr('data-wpbc-add-booking-time-override-start', $start.val()).attr('data-wpbc-add-booking-time-override-end', $end.val());
  return true;
}

/**
 * Open Add/Edit Booking modal.
 *
 * @param {Object} args Modal context.
 * @returns {boolean|undefined}
 */
function wpbc_boo_listing__click__add_booking_modal(args) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__add_booking__section')) {
    return false;
  }
  args = args || {};
  var $modal = jQuery('#wpbc_modal__add_booking__section');
  var $body = jQuery('#wpbc_modal__add_booking__body');
  var nonce = $modal.attr('data-wpbc-add-booking-nonce');
  var mode = args.mode || (args.booking_hash ? 'edit' : 'add');
  var title = 'edit' === mode ? 'Edit booking' : 'Add booking';
  var allow_past = args.allow_past ? 1 : 0;
  if (!allow_past && $modal.find('[data-wpbc-add-booking-allow-past]').first().is(':checked')) {
    allow_past = 1;
  }
  if ('edit' === mode) {
    allow_past = 1;
  }
  $modal.attr('data-wpbc-add-booking-resource-id', '');
  $modal.attr('data-wpbc-add-booking-hash', args.booking_hash || '');
  $modal.attr('data-wpbc-add-booking-id', args.booking_id || '');
  $modal.attr('data-wpbc-add-booking-mode', mode);
  $modal.attr('data-wpbc-add-booking-allow-past', allow_past ? '1' : '0');
  $modal.attr('data-wpbc-add-booking-selected-dates-without-calendar', args.selected_dates_without_calendar || '');
  $modal.attr('data-wpbc-add-booking-selected-dates', args.selected_dates || args.selected_date || '');
  $modal.attr('data-wpbc-add-booking-selected-date', args.selected_date || '');
  $modal.attr('data-wpbc-add-booking-selected-time', args.selected_time || '');
  $modal.attr('data-wpbc-add-booking-time-override-enabled', args.time_override_enabled ? '1' : '0');
  $modal.attr('data-wpbc-add-booking-time-override-source', args.time_override_source || '');
  $modal.attr('data-wpbc-add-booking-time-override-start', args.time_override_start || '');
  $modal.attr('data-wpbc-add-booking-time-override-end', args.time_override_end || '');
  $modal.attr('data-wpbc-add-booking-force-recurrent-time', wpbc_boo_listing__should_force_recurrent_time(args, wpbc_boo_listing__parse_selected_dates(args.selected_dates || args.selected_date)) ? '1' : '0');
  if (!args.time_override_enabled) {
    $modal.find('[data-wpbc-add-booking-time-override-panel]').remove();
  }
  args.allow_past = allow_past;
  wpbc_boo_listing__sync_add_booking_modal_controls($modal, args, mode);
  $modal.find('.wpbc_modal__add_booking__title').text(title);
  $modal.find('.wpbc_modal__add_booking__booking_id').html(args.booking_id ? 'ID: ' + args.booking_id : '');
  $modal.find('#wpbc_modal__add_booking__button_send').text('edit' === mode ? 'Save booking' : 'Add booking');
  $body.html(wpbc_boo_listing__get_add_booking_modal_loading_html());
  $modal.wpbc_my_modal('show');
  jQuery.post(wpbc_url_ajax, {
    action: 'WPBC_AJX_ADD_BOOKING_MODAL',
    nonce: nonce,
    mode: mode,
    booking_id: args.booking_id || '',
    resource_id: args.resource_id || '',
    booking_hash: args.booking_hash || '',
    booking_form: args.booking_form || '',
    allow_past: allow_past,
    selected_dates_without_calendar: args.selected_dates_without_calendar || '',
    selected_dates: args.selected_dates || args.selected_date || '',
    selected_date: args.selected_date || '',
    selected_time: args.selected_time || '',
    time_override_enabled: args.time_override_enabled ? 1 : 0,
    time_override_source: args.time_override_source || '',
    time_override_start: args.time_override_start || '',
    time_override_end: args.time_override_end || ''
  }, function (response) {
    if (!response || !response.success) {
      var message = response && response.data && response.data.message ? response.data.message : 'Unable to load booking form.';
      $body.html('<div class="wpbc-settings-notice notice-warning" style="text-align:left">' + message + '</div>');
      return;
    }
    $modal.attr('data-wpbc-add-booking-resource-id', response.data.resource_id || '');
    $modal.attr('data-wpbc-add-booking-hash', response.data.booking_hash || '');
    $modal.attr('data-wpbc-add-booking-id', response.data.booking_id || '');
    $modal.attr('data-wpbc-add-booking-mode', response.data.mode || mode);
    $modal.attr('data-wpbc-add-booking-allow-past', response.data.allow_past ? '1' : '0');
    $modal.attr('data-wpbc-add-booking-selected-dates-without-calendar', response.data.selected_dates_without_calendar || '');
    $modal.attr('data-wpbc-add-booking-selected-dates', response.data.selected_dates || response.data.selected_date || '');
    $modal.attr('data-wpbc-add-booking-selected-date', response.data.selected_date || '');
    $modal.attr('data-wpbc-add-booking-selected-time', response.data.selected_time || '');
    $modal.attr('data-wpbc-add-booking-time-override-enabled', response.data.time_override_enabled ? '1' : '0');
    $modal.attr('data-wpbc-add-booking-time-override-source', response.data.time_override_source || '');
    $modal.attr('data-wpbc-add-booking-time-override-start', response.data.time_override_start || '');
    $modal.attr('data-wpbc-add-booking-time-override-end', response.data.time_override_end || '');
    wpbc_boo_listing__sync_add_booking_modal_controls($modal, response.data, response.data.mode || mode);
    $modal.find('.wpbc_modal__add_booking__title').text(response.data.title || title);
    $modal.find('.wpbc_modal__add_booking__booking_id').html(response.data.booking_id ? 'ID: ' + response.data.booking_id : '');
    $modal.find('#wpbc_modal__add_booking__button_send').text(response.data.button_title || ('edit' === mode ? 'Save booking' : 'Add booking'));
    wpbc_boo_listing__set_add_booking_modal_body_html($body, response.data.html || '');
    if ('function' === typeof wpbc_hook__init_booking_form_wizard_buttons) {
      wpbc_hook__init_booking_form_wizard_buttons();
    }
    if ('undefined' !== typeof _wpbc) {
      _wpbc.set_other_param('this_page_booking_hash', response.data.booking_hash || '');
      _wpbc.set_other_param('this_page_allow_past', response.data.allow_past ? 1 : 0);
    }
    if ('function' === typeof wpbc_bs_javascript_tooltips) {
      wpbc_bs_javascript_tooltips();
    }
    if ('function' === typeof wpbc_bs_javascript_popover) {
      wpbc_bs_javascript_popover();
    }
    wpbc_boo_listing__preload_add_booking_modal_selection(response.data);
  }).fail(function () {
    $body.html('<div class="wpbc-settings-notice notice-warning" style="text-align:left">Unable to load booking form.</div>');
  });
}

/**
 * Reload Booking Listing after Add/Edit Booking modal saved successfully.
 */
function wpbc_boo_listing__reload_after_add_booking_modal_submit() {
  var $modal = jQuery('#wpbc_modal__add_booking__section');
  if ($modal.length && 'function' === typeof $modal.wpbc_my_modal) {
    $modal.wpbc_my_modal('hide');
  }
  if ('function' === typeof window.wpbc_ajx_booking_send_search_request_with_params && 'undefined' !== typeof window.wpbc_ajx_booking_listing) {
    window.wpbc_ajx_booking_send_search_request_with_params({});
    return;
  }
  if ('function' === typeof window.wpbc_ajx_booking__actual_listing__show) {
    window.wpbc_ajx_booking__actual_listing__show();
  }
}

/**
 * Submit Add/Edit Booking modal form.
 *
 * @returns {boolean|undefined}
 */
function wpbc_boo_listing__submit__add_booking_modal() {
  var $modal = jQuery('#wpbc_modal__add_booking__section');
  var $form = $modal.find('form.booking_form').first();
  var resource_id = 0;
  if ($form.length) {
    resource_id = parseInt(($form.attr('id') || '').replace('booking_form', ''), 10);
  }
  if (!resource_id) {
    resource_id = parseInt($modal.attr('data-wpbc-add-booking-resource-id'), 10);
  }
  if (!resource_id) {
    return false;
  }
  var submit_form = $form.length ? $form.get(0) : document.getElementById('booking_form' + resource_id);
  var locale = 'undefined' !== typeof _wpbc ? _wpbc.get_other_param('locale_active') : '';
  var submit_result;
  if (!wpbc_boo_listing__prepare_add_booking_modal_time_override(resource_id)) {
    return false;
  }
  jQuery('body').off('wpbc_booking_form_submit_success.wpbc_add_booking_modal_reload').on('wpbc_booking_form_submit_success.wpbc_add_booking_modal_reload', function (event, submitted_resource_id) {
    if (parseInt(submitted_resource_id, 10) !== resource_id) {
      return;
    }
    jQuery('body').off('wpbc_booking_form_submit_success.wpbc_add_booking_modal_reload');
    if (!jQuery('#wpbc_modal__add_booking__section').is(':visible')) {
      return;
    }
    wpbc_boo_listing__reload_after_add_booking_modal_submit();
  });
  submit_result = wpbc_booking_form_submit(submit_form, resource_id, locale);
  if (false === submit_result) {
    jQuery('body').off('wpbc_booking_form_submit_success.wpbc_add_booking_modal_reload');
  }
  return submit_result;
}

/**
 * Change payment Cost.
 *
 * @param booking_id			- ID of booking.
 * @param cost	                - payment cost.
 */
function wpbc_boo_listing__click__set_booking_cost(booking_id, cost) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__booking_cost_edit__section')) {
    return false;
  }

  // Set booking cost.
  jQuery('#wpbc_modal__booking_cost_edit__value').val(cost);

  // Set booking ID.
  jQuery('#wpbc_modal__booking_cost_edit__booking_id').val(booking_id);

  // ID title.
  jQuery('.wpbc_modal__booking_cost_edit__booking_id').html('ID: ' + booking_id);

  // Show Modal.
  jQuery('#wpbc_modal__booking_cost_edit__section').wpbc_my_modal('show');

  // Set focus to input.
  jQuery('#wpbc_modal__booking_cost_edit__value').trigger('focus');
}

/**
 * Change payment Status.
 *
 * @param booking_id			- ID of booking.
 * @param selected_pay_status	- payment status.
 */
function wpbc_boo_listing__click__set_payment_status(booking_id, selected_pay_status) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__payment_status_edit__section')) {
    return false;
  }
  var jSelect = jQuery('#wpbc_modal__payment_status_edit__value');

  // Select Status.
  if (!isNaN(parseFloat(selected_pay_status)) || '' === selected_pay_status) {
    // Is it float - then  it's unknown.
    jSelect.find('option[value="1"]').prop('selected', true); // Unknown  value is '1' in select box.
  } else {
    jSelect.find('option[value="' + selected_pay_status + '"]').prop('selected', true); // Otherwise known payment status.
  }
  // Set booking ID.
  jQuery('#wpbc_modal__payment_status_edit__booking_id').val(booking_id);

  // ID title.
  jQuery('.wpbc_modal__payment_status_edit__booking_id').html('ID: ' + booking_id);

  // Show Modal.
  jQuery('#wpbc_modal__payment_status_edit__section').wpbc_my_modal('show');

  // Set focus to input.
  jQuery('#wpbc_modal__payment_status_edit__value').trigger('focus');
}

/**
 * Send payment request
 *
 * @param booking_id
 * @param visitorbookingpayurl
 * @param cost
 * @returns {boolean}
 */
function wpbc_boo_listing__click__send_payment_request(booking_id, visitorbookingpayurl, cost) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__send_payment_request__section')) {
    return false;
  }

  // Set booking cost.
  jQuery('#wpbc_modal__send_payment_request__url').val(visitorbookingpayurl);

  // Set booking ID.
  jQuery('#wpbc_modal__send_payment_request__booking_id').val(booking_id);

  // ID title.
  jQuery('.wpbc_modal__send_payment_request__booking_id').html('ID: ' + booking_id);

  // Cost.
  jQuery('.wpbc_modal__send_payment_request__cost').html(cost);

  // Show Modal.
  jQuery('#wpbc_modal__send_payment_request__section').wpbc_my_modal('show');

  // Set focus to input.
  jQuery('#wpbc_modal__send_payment_request__value').trigger('focus');
}

/**
 * Save Notes
 *
 * @param booking_id
 * @param note_text
 * @returns {boolean}
 */
function wpbc_boo_listing__click__set_booking_note(booking_id, note_text) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__set_booking_note__section')) {
    return false;
  }

  // Set Note.
  jQuery('#wpbc_modal__set_booking_note__value').val(note_text);

  // Set booking ID.
  jQuery('#wpbc_modal__set_booking_note__booking_id').val(booking_id);

  // ID title.
  jQuery('.wpbc_modal__set_booking_note__booking_id').html('ID: ' + booking_id);

  // Show Modal.
  jQuery('#wpbc_modal__set_booking_note__section').wpbc_my_modal('show');

  // Set focus to input. // jQuery( '#wpbc_modal__set_booking_note__value' ).trigger( 'focus' ); .
  jQuery('#wpbc_modal__set_booking_note__value').scrollTop(0);
}

/**
 * Change Resource for Booking
 *
 * @param booking_id			- ID of booking.
 * @param resource_id           - ID of booking resource.
 */
function wpbc_boo_listing__click__change_booking_resource(booking_id, resource_id) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__change_booking_resource__section')) {
    return false;
  }

  // Select booking resource  that belong to  booking.
  jQuery('#wpbc_modal__change_booking_resource__resource_id').val(resource_id).trigger('change');

  // Set booking ID.
  jQuery('#wpbc_modal__change_booking_resource__booking_id').val(booking_id);
  // ID title.
  jQuery('.wpbc_modal__change_booking_resource__booking_id').html('ID: ' + booking_id);

  // Show Modal.
  jQuery('#wpbc_modal__change_booking_resource__section').wpbc_my_modal('show');

  // Set focus to input.
  jQuery('#wpbc_modal__change_booking_resource__resource_id').trigger('focus');
}

/**
 * Set unavailable times for booking resource and dates.
 *
 * @param booking_id    ID of booking.
 * @param resource_id   ID of booking resource.
 * @param date_start    Booking start date.
 * @param date_end      Booking end date.
 */
function wpbc_boo_listing__click__set_unavailable_times(booking_id, resource_id, date_start, date_end) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__set_unavailable_times__section')) {
    return false;
  }
  var $modal = jQuery('#wpbc_modal__set_unavailable_times__section');
  var $page = $modal.find('.wpbc_ts_page').first();
  if (booking_id) {
    jQuery('.wpbc_modal__set_unavailable_times__booking_id').html('ID: ' + booking_id);
  } else {
    jQuery('.wpbc_modal__set_unavailable_times__booking_id').html('');
  }
  $modal.wpbc_my_modal('show');
  if ('function' === typeof window.wpbc_availability_timeslots_init) {
    window.wpbc_availability_timeslots_init($page);
  }
  if ('function' === typeof window.wpbc_availability_timeslots_set_context) {
    window.wpbc_availability_timeslots_set_context($page, {
      resource_id: resource_id,
      date_start: date_start,
      date_end: date_end
    });
  }
}

/**
 * Duplicate Booking into another resource.
 *
 * @param booking_id			- ID of booking.
 * @param resource_id           - ID of booking resource.
 */
function wpbc_boo_listing__click__duplicate_booking_to_other_resource(booking_id, resource_id) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__duplicate_booking_to_other_resource__section')) {
    return false;
  }

  // Select booking resource  that belong to  booking.
  jQuery('#wpbc_modal__duplicate_booking_to_other_resource__resource_id').val(resource_id).trigger('change');

  // Set booking ID.
  jQuery('#wpbc_modal__duplicate_booking_to_other_resource__booking_id').val(booking_id);
  // ID title.
  jQuery('.wpbc_modal__duplicate_booking_to_other_resource__booking_id').html('ID: ' + booking_id);

  // Show Modal.
  jQuery('#wpbc_modal__duplicate_booking_to_other_resource__section').wpbc_my_modal('show');

  // Set focus to input.
  jQuery('#wpbc_modal__duplicate_booking_to_other_resource__resource_id').trigger('focus');
}

/**
 * Change Locale of Booking.
 *
 * @param booking_id			- ID of booking.
 * @param resource_id           - ID of booking resource.
 */
function wpbc_boo_listing__click__set_booking_locale(booking_id, selected_locale_value) {
  if (!wpbc_is_modal_accessible('#wpbc_modal__set_booking_locale__section')) {
    return false;
  }

  // Select booking Locale  that belong to  booking.
  jQuery('#wpbc_modal__set_booking_locale').val(selected_locale_value).trigger('change');

  // var jSelect = jQuery( '#set_booking_locale__resource_select' );
  // jSelect.find( 'option[value="' + resource_id + '"]' ).prop( 'selected', true );		// Otherwise known payment status.

  // Set booking ID.
  jQuery('#wpbc_modal__set_booking_locale__booking_id').val(booking_id);
  // ID title.
  jQuery('.wpbc_modal__set_booking_locale__booking_id').html('ID: ' + booking_id);

  // Show Modal.
  jQuery('#wpbc_modal__set_booking_locale__section').wpbc_my_modal('show');

  // Set focus to input.
  jQuery('#wpbc_modal__set_booking_locale').trigger('focus');
}

// ---------------------------------------------------------------------------------------------------------------------
// == Filter Toolbar ==
// ---------------------------------------------------------------------------------------------------------------------
/**
 * == "Sort By" Button ==
 * This function update Title in Dropdown menu.
 * It executed, after receving Ajax response.
 * And based on parameters of this response, we get option title from dropdown list options and show it in toggle title.
 */
function wpbc_boo_listing__init_hook__sort_by() {
  var el_id = 'wh_sort';
  var parameter_value = wpbc_ajx_booking_listing.search_get_param(el_id);
  var j_option_link = jQuery('.ul_dropdown_menu_li__' + el_id + '__' + parameter_value);
  if (j_option_link.length) {
    jQuery('.ul_dropdown_menu__' + el_id + ' .ul_dropdown_menu_toggle .selected_value').html(j_option_link.html());
  } else {
    jQuery('.ul_dropdown_menu__' + el_id + ' .ul_dropdown_menu_toggle .selected_value').html('---');
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// == Listing Header Table ==
// ---------------------------------------------------------------------------------------------------------------------
/**
 * == "Expand All Rows" Button ==
 */
function wpbc_boo_listing__click__expand_all_rows() {
  jQuery('.wpbc_row_wrap').removeClass('max_height_a');
  jQuery('.wpbc_row_wrap .wpbc_icn_expand_less').show();
  jQuery('.wpbc_row_wrap .wpbc_icn_expand_more').hide();
  jQuery('.wpbc_btn_expand_colapse_all').toggle();
}

/**
 * == "Colpase All Rows" Button ==
 */
function wpbc_boo_listing__click__colapse_all_rows() {
  jQuery('.wpbc_row_wrap').addClass('max_height_a');
  jQuery('.wpbc_row_wrap .wpbc_icn_expand_less').hide();
  jQuery('.wpbc_row_wrap .wpbc_icn_expand_more').show();
  jQuery('.wpbc_btn_expand_colapse_all').toggle();
}
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5jbHVkZXMvcGFnZS1ib29raW5ncy9fb3V0L2Jvb19saXN0aW5nX19hY3Rpb25zLmpzIiwibmFtZXMiOlsid3BiY19pc19tb2RhbF9hY2Nlc3NpYmxlIiwiaHRtbF9pZCIsImpRdWVyeSIsIndwYmNfbXlfbW9kYWwiLCJhbGVydCIsIndwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19hZGRfYm9va2luZ19tb2RhbF9mcm9tX3JvdyIsImJvb2tpbmdfaWQiLCJyZXNvdXJjZV9pZCIsImJvb2tpbmdfaGFzaCIsImJvb2tpbmdfZm9ybSIsIndwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19hZGRfYm9va2luZ19tb2RhbCIsIm1vZGUiLCJ3cGJjX2Jvb19saXN0aW5nX19zZXRfYWRkX2Jvb2tpbmdfbW9kYWxfYm9keV9odG1sIiwiJGJvZHkiLCJodG1sIiwiJGh0bWwiLCJhcHBlbmQiLCJwYXJzZUhUTUwiLCJkb2N1bWVudCIsIiRzY3JpcHRzIiwiZmluZCIsInJlbW92ZSIsImNvbnRlbnRzIiwiZWFjaCIsInR5cGUiLCJhdHRyIiwidG9Mb3dlckNhc2UiLCJzcmMiLCJjb2RlIiwidGV4dCIsInRleHRDb250ZW50IiwiaW5uZXJIVE1MIiwidGVzdCIsImFqYXgiLCJ1cmwiLCJkYXRhVHlwZSIsImNhY2hlIiwiYXN5bmMiLCJnbG9iYWxFdmFsIiwid3BiY19ib29fbGlzdGluZ19fZ2V0X2FkZF9ib29raW5nX21vZGFsX2xvYWRpbmdfaHRtbCIsIndwYmNfYm9vX2xpc3RpbmdfX25vcm1hbGl6ZV90aW1lX3ZhbHVlIiwidmFsdWUiLCJTdHJpbmciLCJyZXBsYWNlIiwid3BiY19ib29fbGlzdGluZ19fdHJpbV90ZXh0Iiwid3BiY19ib29fbGlzdGluZ19fcGFyc2Vfc2VsZWN0ZWRfdGltZV9yYW5nZSIsInNlbGVjdGVkX3RpbWUiLCJ0aW1lX3BhcnRzIiwic3BsaXQiLCJzdGFydF90aW1lIiwiZW5kX3RpbWUiLCJ3cGJjX2Jvb19saXN0aW5nX19wYXJzZV9zZWxlY3RlZF9kYXRlcyIsInNlbGVjdGVkX2RhdGVzIiwiZGF0ZXMiLCJzZWVuIiwiQXJyYXkiLCJpc0FycmF5IiwibWFwIiwiZGF0ZSIsIndwYmNfYm9vX2xpc3RpbmdfX3NldF9tb2RhbF9kYXlzX3NlbGVjdF9tb2RlX292ZXJyaWRlIiwiaXNfZm9yY2VkIiwiJG1vZGFsIiwib3JpZ2luYWxWYWx1ZSIsIl93cGJjIiwiY2FsZW5kYXJfX2dldF9wYXJhbV92YWx1ZSIsImNhbGVuZGFyX19zZXRfcGFyYW1fdmFsdWUiLCJvZmYiLCJvbiIsInJlc3RvcmVSZXNvdXJjZUlkIiwicGFyc2VJbnQiLCJyZXN0b3JlVmFsdWUiLCJyZW1vdmVBdHRyIiwid3BiY19ib29fbGlzdGluZ19feW1kX3RvX2RkbW15eXl5IiwieW1kX2RhdGUiLCJkYXRlUGFydHMiLCJsZW5ndGgiLCJ3cGJjX2Jvb19saXN0aW5nX19zeW5jX3NlbGVjdGVkX2RhdGVzX3RvX2Jvb2tpbmdfZm9ybSIsImZvcm1hdHRlZF9kYXRlcyIsImRhdGVWYWx1ZSIsImpvaW4iLCJ2YWwiLCJ3cGJjX2Rpc2FibGVfdGltZV9maWVsZHNfaW5fYm9va2luZ19mb3JtIiwidHJpZ2dlciIsIndwYmNfYm9vX2xpc3RpbmdfX2F1dG9fc2VsZWN0X2RhdGVzX2luX2NhbGVuZGFyIiwiaXNfZm9yY2VfbXVsdGlwbGUiLCJhdHRlbXB0cyIsIm1heEF0dGVtcHRzIiwiZXZlbnROYW1lIiwiYXBwbHlTZWxlY3Rpb24iLCJ3cGJjX2F1dG9fc2VsZWN0X2RhdGVzX2luX2NhbGVuZGFyIiwic2VsZWN0ZWRDb3VudCIsImV2ZW50IiwibG9hZGVkX3Jlc291cmNlX2lkIiwid2luZG93Iiwic2V0VGltZW91dCIsInJldHJ5U2VsZWN0aW9uIiwid3BiY19ib29fbGlzdGluZ19fc2hvdWxkX2ZvcmNlX3JlY3VycmVudF90aW1lIiwiZGF0YSIsInRpbWVfb3ZlcnJpZGVfZW5hYmxlZCIsInRpbWVfb3ZlcnJpZGVfc291cmNlIiwid3BiY19ib29fbGlzdGluZ19fc2V0X21vZGFsX3JlY3VycmVudF90aW1lX292ZXJyaWRlIiwid3BiY19ib29fbGlzdGluZ19fZ2V0X2FkZF9ib29raW5nX21vZGFsX3RpbWVfZmllbGRzIiwiJGZvcm0iLCJzZWxlY3RvciIsImZpbHRlciIsIiRmaWVsZCIsImNsb3Nlc3QiLCJ0YWdOYW1lIiwid3BiY19ib29fbGlzdGluZ19fc2VsZWN0X3RpbWVfb3B0aW9uIiwiJHNlbGVjdCIsImV4cGVjdGVkX3ZhbHVlcyIsImRpZF9zZWxlY3QiLCJub3JtYWxpemVkX2V4cGVjdGVkIiwiaW5kZXgiLCJwdXNoIiwiJG9wdGlvbiIsIm9wdGlvbl92YWx1ZSIsImluQXJyYXkiLCJwcm9wIiwid3BiY19ib29fbGlzdGluZ19faGFzX2FkZF9ib29raW5nX21vZGFsX3RpbWVfZmllbGRzIiwid3BiY19ib29fbGlzdGluZ19fZW5zdXJlX2FkZF9ib29raW5nX21vZGFsX3NlbGVjdGVkX3RpbWVfZmllbGRzIiwiJHdyYXAiLCIkaW5zZXJ0X2JlZm9yZSIsImZpcnN0IiwiYmVmb3JlIiwid3BiY19ib29fbGlzdGluZ19fZW5zdXJlX2FkZF9ib29raW5nX21vZGFsX3RpbWVfb3ZlcnJpZGVfcGFuZWwiLCJwYXJzZWRfdGltZSIsInRpbWVfb3ZlcnJpZGVfc3RhcnQiLCJ0aW1lX292ZXJyaWRlX2VuZCIsIiRmb290ZXJfc2xvdCIsInRvZ2dsZV9pZCIsInByZXBlbmQiLCJ3cGJjX2Jvb19saXN0aW5nX19hcHBseV9hZGRfYm9va2luZ19tb2RhbF90aW1lX292ZXJyaWRlX3N0YXRlIiwiJGVuYWJsZWQiLCJpc19lbmFibGVkIiwiaXMiLCIkb3ZlcnJpZGVfZmllbGRzIiwiJGZvcm1fdGltZV9maWVsZHMiLCJ0b2dnbGVDbGFzcyIsImFkZENsYXNzIiwicmVtb3ZlQ2xhc3MiLCJ3cGJjX2Jvb19saXN0aW5nX19hcHBseV9hZGRfYm9va2luZ19tb2RhbF9zZWxlY3RlZF90aW1lIiwiaGFzX3RpbWVfZmllbGRzIiwibm90Iiwid3BiY19ib29fbGlzdGluZ19fcHJlbG9hZF9hZGRfYm9va2luZ19tb2RhbF9zZWxlY3Rpb24iLCJzZWxlY3RlZF9kYXRlIiwic2VsZWN0ZWRfZGF0ZXNfd2l0aG91dF9jYWxlbmRhciIsImlzX3RpbWVfb3ZlcnJpZGUiLCJpc19mb3JjZV9yZWN1cnJlbnRfdGltZSIsImFwcGx5X3RpbWUiLCJpc19jYWxlbmRhcl9kYXRhX2xvYWRlZCIsImJvb2tpbmdzX2luX2NhbGVuZGFyX19nZXRfZm9yX2RhdGUiLCJvbmUiLCJ3cGJjX2Jvb19saXN0aW5nX19zeW5jX2FkZF9ib29raW5nX21vZGFsX2NvbnRyb2xzIiwiJHJlc291cmNlX2NvbnRyb2wiLCIkcmVzb3VyY2Vfc2VsZWN0IiwiJGZvcm1fc2VsZWN0IiwiJGZvcm1fZWRpdF9saW5rIiwiJGFsbG93X3Bhc3RfY29udHJvbCIsIiRhbGxvd19wYXN0X3RvZ2dsZSIsIiRhcHBvaW50bWVudF9lbnRyeSIsImN1cnJlbnRfbW9kZSIsImhpZGUiLCJzaG93IiwidG9nZ2xlIiwid3BiY19ib29fbGlzdGluZ19fc3luY19hZGRfYm9va2luZ19tb2RhbF9mb3JtX2VkaXRfbGluayIsImFsbG93X3Bhc3QiLCJmb3JtX25hbWUiLCJiYXNlX3VybCIsInNlcGFyYXRvciIsImluZGV4T2YiLCJlbmNvZGVVUklDb21wb25lbnQiLCJ3cGJjX2Jvb19saXN0aW5nX19pbml0X2FkZF9ib29raW5nX21vZGFsX2NvbnRyb2xzIiwiY2hhbmdlZF9pZCIsInJlYWR5Iiwid3BiY19ib29fbGlzdGluZ19fcHJlcGFyZV9hZGRfYm9va2luZ19tb2RhbF90aW1lX292ZXJyaWRlIiwiJHN0YXJ0IiwiJGVuZCIsIndwYmNfZnJvbnRfZW5kX19zaG93X21lc3NhZ2VfX3dhcm5pbmciLCJnZXQiLCJhcmdzIiwibm9uY2UiLCJ0aXRsZSIsInBvc3QiLCJ3cGJjX3VybF9hamF4IiwiYWN0aW9uIiwicmVzcG9uc2UiLCJzdWNjZXNzIiwibWVzc2FnZSIsImJ1dHRvbl90aXRsZSIsIndwYmNfaG9va19faW5pdF9ib29raW5nX2Zvcm1fd2l6YXJkX2J1dHRvbnMiLCJzZXRfb3RoZXJfcGFyYW0iLCJ3cGJjX2JzX2phdmFzY3JpcHRfdG9vbHRpcHMiLCJ3cGJjX2JzX2phdmFzY3JpcHRfcG9wb3ZlciIsImZhaWwiLCJ3cGJjX2Jvb19saXN0aW5nX19yZWxvYWRfYWZ0ZXJfYWRkX2Jvb2tpbmdfbW9kYWxfc3VibWl0Iiwid3BiY19hanhfYm9va2luZ19zZW5kX3NlYXJjaF9yZXF1ZXN0X3dpdGhfcGFyYW1zIiwid3BiY19hanhfYm9va2luZ19saXN0aW5nIiwid3BiY19hanhfYm9va2luZ19fYWN0dWFsX2xpc3RpbmdfX3Nob3ciLCJ3cGJjX2Jvb19saXN0aW5nX19zdWJtaXRfX2FkZF9ib29raW5nX21vZGFsIiwic3VibWl0X2Zvcm0iLCJnZXRFbGVtZW50QnlJZCIsImxvY2FsZSIsImdldF9vdGhlcl9wYXJhbSIsInN1Ym1pdF9yZXN1bHQiLCJzdWJtaXR0ZWRfcmVzb3VyY2VfaWQiLCJ3cGJjX2Jvb2tpbmdfZm9ybV9zdWJtaXQiLCJ3cGJjX2Jvb19saXN0aW5nX19jbGlja19fc2V0X2Jvb2tpbmdfY29zdCIsImNvc3QiLCJ3cGJjX2Jvb19saXN0aW5nX19jbGlja19fc2V0X3BheW1lbnRfc3RhdHVzIiwic2VsZWN0ZWRfcGF5X3N0YXR1cyIsImpTZWxlY3QiLCJpc05hTiIsInBhcnNlRmxvYXQiLCJ3cGJjX2Jvb19saXN0aW5nX19jbGlja19fc2VuZF9wYXltZW50X3JlcXVlc3QiLCJ2aXNpdG9yYm9va2luZ3BheXVybCIsIndwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19zZXRfYm9va2luZ19ub3RlIiwibm90ZV90ZXh0Iiwic2Nyb2xsVG9wIiwid3BiY19ib29fbGlzdGluZ19fY2xpY2tfX2NoYW5nZV9ib29raW5nX3Jlc291cmNlIiwid3BiY19ib29fbGlzdGluZ19fY2xpY2tfX3NldF91bmF2YWlsYWJsZV90aW1lcyIsImRhdGVfc3RhcnQiLCJkYXRlX2VuZCIsIiRwYWdlIiwid3BiY19hdmFpbGFiaWxpdHlfdGltZXNsb3RzX2luaXQiLCJ3cGJjX2F2YWlsYWJpbGl0eV90aW1lc2xvdHNfc2V0X2NvbnRleHQiLCJ3cGJjX2Jvb19saXN0aW5nX19jbGlja19fZHVwbGljYXRlX2Jvb2tpbmdfdG9fb3RoZXJfcmVzb3VyY2UiLCJ3cGJjX2Jvb19saXN0aW5nX19jbGlja19fc2V0X2Jvb2tpbmdfbG9jYWxlIiwic2VsZWN0ZWRfbG9jYWxlX3ZhbHVlIiwid3BiY19ib29fbGlzdGluZ19faW5pdF9ob29rX19zb3J0X2J5IiwiZWxfaWQiLCJwYXJhbWV0ZXJfdmFsdWUiLCJzZWFyY2hfZ2V0X3BhcmFtIiwial9vcHRpb25fbGluayIsIndwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19leHBhbmRfYWxsX3Jvd3MiLCJ3cGJjX2Jvb19saXN0aW5nX19jbGlja19fY29sYXBzZV9hbGxfcm93cyJdLCJzb3VyY2VzIjpbImluY2x1ZGVzL3BhZ2UtYm9va2luZ3MvX3NyYy9ib29fbGlzdGluZ19fYWN0aW9ucy5qcyJdLCJzb3VyY2VzQ29udGVudCI6WyIvKipcclxuICogQm9va2luZyBBY3Rpb25zIGluIEJvb2tpbmcgTGlzdGluZy5cclxuICpcclxuICogQHZlcnNpb24gICAgIDEuMFxyXG4gKiBAcGFja2FnZSAgICAgQm9va2luZyBDYWxlbmRhclxyXG4gKiBAYXV0aG9yICAgICAgd3BkZXZlbG9wXHJcbiAqXHJcbiAqIEB3ZWItc2l0ZSAgICBodHRwczovL3dwYm9va2luZ2NhbGVuZGFyLmNvbS9cclxuICogQGVtYWlsICAgICAgIGluZm9Ad3Bib29raW5nY2FsZW5kYXIuY29tXHJcbiAqIEBtb2RpZmllZCAgICAyMDI1LTA0LTA4XHJcbiAqL1xyXG5cclxuLyoqXHJcbiAqIENoZWNrIGlmIHdlIGNhbiBvcGVuIG1vZGFsLlxyXG4gKlxyXG4gKiBAcGFyYW0gaHRtbF9pZCAgICAgIElEIG9mIG1vZGFsIHdpbmRvdywgZS5nLjogJyN3cGJjX21vZGFsX19wYXltZW50X3N0YXR1c19lZGl0X19zZWN0aW9uJ1xyXG4gKlxyXG4gKiBAcmV0dXJucyB7Ym9vbGVhbn1cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfaXNfbW9kYWxfYWNjZXNzaWJsZSggaHRtbF9pZCApIHtcclxuXHRpZiAoICdmdW5jdGlvbicgIT09IHR5cGVvZiAoalF1ZXJ5KCBodG1sX2lkICkud3BiY19teV9tb2RhbCkgKSB7XHJcblx0XHRhbGVydCggJ1dhcm5pbmchIHdwYmNfbXlfbW9kYWwgbW9kdWxlIGhhcyBub3QgZm91bmQuIFBsZWFzZSwgcmVjaGVjayBhYm91dCBhbnkgY29uZmxpY3RzIGJ5IGRlYWN0aXZhdGluZyBvdGhlciBwbHVnaW5zLicgKTtcclxuXHRcdHJldHVybiBmYWxzZTtcclxuXHR9XHJcblx0cmV0dXJuIHRydWU7XHJcbn1cclxuXHJcblxyXG4vLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuLy8gPT0gQWN0aW9ucywgd2hpbGUgY2xpa2luZyBvbiBvcHRpb24gZHJvcGRvd24gPT1cclxuLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXHJcblxyXG4vKipcclxuICogT3BlbiBBZGQvRWRpdCBCb29raW5nIG1vZGFsIGZyb20gQm9va2luZyBMaXN0aW5nIHJvdyB2YWx1ZXMuXHJcbiAqXHJcbiAqIEBwYXJhbSB7c3RyaW5nfG51bWJlcn0gYm9va2luZ19pZCBCb29raW5nIElELlxyXG4gKiBAcGFyYW0ge3N0cmluZ3xudW1iZXJ9IHJlc291cmNlX2lkIFJlc291cmNlIElELlxyXG4gKiBAcGFyYW0ge3N0cmluZ30gYm9va2luZ19oYXNoIEJvb2tpbmcgaGFzaC5cclxuICogQHBhcmFtIHtzdHJpbmd9IGJvb2tpbmdfZm9ybSBDdXN0b20gYm9va2luZyBmb3JtIG5hbWUuXHJcbiAqIEByZXR1cm5zIHtib29sZWFufHVuZGVmaW5lZH1cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19hZGRfYm9va2luZ19tb2RhbF9mcm9tX3JvdyggYm9va2luZ19pZCwgcmVzb3VyY2VfaWQsIGJvb2tpbmdfaGFzaCwgYm9va2luZ19mb3JtICl7XHJcblxyXG5cdGlmICggISBib29raW5nX2hhc2ggKSB7XHJcblx0XHRyZXR1cm4gZmFsc2U7XHJcblx0fVxyXG5cclxuXHRyZXR1cm4gd3BiY19ib29fbGlzdGluZ19fY2xpY2tfX2FkZF9ib29raW5nX21vZGFsKCB7XHJcblx0XHRtb2RlICAgICAgICAgOiAnZWRpdCcsXHJcblx0XHRib29raW5nX2lkICAgOiBib29raW5nX2lkIHx8ICcnLFxyXG5cdFx0cmVzb3VyY2VfaWQgIDogcmVzb3VyY2VfaWQgfHwgJycsXHJcblx0XHRib29raW5nX2hhc2ggOiBib29raW5nX2hhc2ggfHwgJycsXHJcblx0XHRib29raW5nX2Zvcm0gOiBib29raW5nX2Zvcm0gfHwgJydcclxuXHR9ICk7XHJcbn1cclxuXHJcbi8qKlxyXG4gKiBJbnNlcnQgQUpBWC1yZW5kZXJlZCBBZGQvRWRpdCBCb29raW5nIEhUTUwgYW5kIHJ1biBpdHMgaW5saW5lIGxpZmVjeWNsZSBzY3JpcHRzIG9uY2UuXHJcbiAqXHJcbiAqIEBwYXJhbSB7T2JqZWN0fSAkYm9keSBNb2RhbCBib2R5IGpRdWVyeSBvYmplY3QuXHJcbiAqIEBwYXJhbSB7c3RyaW5nfSBodG1sIFJlbmRlcmVkIGNvbXBvbmVudCBIVE1MLlxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fc2V0X2FkZF9ib29raW5nX21vZGFsX2JvZHlfaHRtbCggJGJvZHksIGh0bWwgKXtcclxuXHJcblx0dmFyICRodG1sICAgID0galF1ZXJ5KCAnPGRpdiAvPicgKS5hcHBlbmQoIGpRdWVyeS5wYXJzZUhUTUwoIGh0bWwgfHwgJycsIGRvY3VtZW50LCB0cnVlICkgKTtcclxuXHR2YXIgJHNjcmlwdHMgPSAkaHRtbC5maW5kKCAnc2NyaXB0JyApLnJlbW92ZSgpO1xyXG5cclxuXHQkYm9keS5odG1sKCAkaHRtbC5jb250ZW50cygpICk7XHJcblxyXG5cdCRzY3JpcHRzLmVhY2goIGZ1bmN0aW9uKCl7XHJcblx0XHR2YXIgdHlwZSA9ICggalF1ZXJ5KCB0aGlzICkuYXR0ciggJ3R5cGUnICkgfHwgJycgKS50b0xvd2VyQ2FzZSgpO1xyXG5cdFx0dmFyIHNyYyAgPSBqUXVlcnkoIHRoaXMgKS5hdHRyKCAnc3JjJyApO1xyXG5cdFx0dmFyIGNvZGUgPSB0aGlzLnRleHQgfHwgdGhpcy50ZXh0Q29udGVudCB8fCB0aGlzLmlubmVySFRNTCB8fCAnJztcclxuXHJcblx0XHRpZiAoIHR5cGUgJiYgISAvXih0ZXh0fGFwcGxpY2F0aW9uKVxcLyh4LSk/amF2YXNjcmlwdCQvLnRlc3QoIHR5cGUgKSApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggc3JjICkge1xyXG5cdFx0XHRqUXVlcnkuYWpheCgge1xyXG5cdFx0XHRcdHVybCAgICAgIDogc3JjLFxyXG5cdFx0XHRcdGRhdGFUeXBlIDogJ3NjcmlwdCcsXHJcblx0XHRcdFx0Y2FjaGUgICAgOiB0cnVlLFxyXG5cdFx0XHRcdGFzeW5jICAgIDogZmFsc2VcclxuXHRcdFx0fSApO1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCBjb2RlICkge1xyXG5cdFx0XHRqUXVlcnkuZ2xvYmFsRXZhbCggY29kZSApO1xyXG5cdFx0fVxyXG5cdH0gKTtcclxufVxyXG5cclxuLyoqXHJcbiAqIEdldCBtb2RhbCBsb2FkaW5nIHNwaW5uZXIgSFRNTC5cclxuICpcclxuICogQHJldHVybnMge3N0cmluZ31cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX2dldF9hZGRfYm9va2luZ19tb2RhbF9sb2FkaW5nX2h0bWwoKXtcclxuXHRyZXR1cm4gJzxkaXYgY2xhc3M9XCJ3cGJjX3NwaW5zX2xvYWRpbmdfY29udGFpbmVyXCI+J1xyXG5cdFx0KyAnPGRpdiBjbGFzcz1cIndwYmNfYm9va2luZ19mb3JtX3NwaW5fbG9hZGVyXCI+J1xyXG5cdFx0KyAnPGRpdiBjbGFzcz1cIndwYmNfc3BpbnNfbG9hZGVyX3dyYXBwZXJcIj4nXHJcblx0XHQrICc8ZGl2IGNsYXNzPVwid3BiY19zcGluX2xvYWRlcl9vbmVfbmV3XCI+PC9kaXY+J1xyXG5cdFx0KyAnPC9kaXY+J1xyXG5cdFx0KyAnPC9kaXY+J1xyXG5cdFx0KyAnPHNwYW4+TG9hZGluZy4uLjwvc3Bhbj4nXHJcblx0XHQrICc8L2Rpdj4nO1xyXG59XHJcblxyXG4vKipcclxuICogTm9ybWFsaXplIHRpbWUgb3B0aW9uIHZhbHVlcyBmb3IgY29tcGFyaXNvbi5cclxuICpcclxuICogQHBhcmFtIHtzdHJpbmd9IHZhbHVlIFRpbWUgb3IgdGltZS1yYW5nZSB2YWx1ZS5cclxuICogQHJldHVybnMge3N0cmluZ31cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX25vcm1hbGl6ZV90aW1lX3ZhbHVlKCB2YWx1ZSApe1xyXG5cdHJldHVybiBTdHJpbmcoIHZhbHVlIHx8ICcnICkucmVwbGFjZSggL1xccysvZywgJycgKS50b0xvd2VyQ2FzZSgpO1xyXG59XHJcblxyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX190cmltX3RleHQoIHZhbHVlICl7XHJcblx0cmV0dXJuIFN0cmluZyggdmFsdWUgfHwgJycgKS5yZXBsYWNlKCAvXlxccyt8XFxzKyQvZywgJycgKTtcclxufVxyXG5cclxuLyoqXHJcbiAqIFBhcnNlIFwiSEg6TU0gLSBISDpNTVwiIHNlbGVjdGVkIHRpbWUgaW50byBzdGFydC9lbmQgdmFsdWVzLlxyXG4gKlxyXG4gKiBAcGFyYW0ge3N0cmluZ30gc2VsZWN0ZWRfdGltZSBUaW1lIHJhbmdlLlxyXG4gKiBAcmV0dXJucyB7e3N0YXJ0X3RpbWU6c3RyaW5nLGVuZF90aW1lOnN0cmluZ319XHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19wYXJzZV9zZWxlY3RlZF90aW1lX3JhbmdlKCBzZWxlY3RlZF90aW1lICl7XHJcblxyXG5cdHZhciB0aW1lX3BhcnRzID0gU3RyaW5nKCBzZWxlY3RlZF90aW1lIHx8ICcnICkuc3BsaXQoICcgLSAnICk7XHJcblxyXG5cdHJldHVybiB7XHJcblx0XHRzdGFydF90aW1lOiB3cGJjX2Jvb19saXN0aW5nX190cmltX3RleHQoIHRpbWVfcGFydHNbMF0gKSxcclxuXHRcdGVuZF90aW1lOiB3cGJjX2Jvb19saXN0aW5nX190cmltX3RleHQoIHRpbWVfcGFydHNbMV0gKVxyXG5cdH07XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX3BhcnNlX3NlbGVjdGVkX2RhdGVzKCBzZWxlY3RlZF9kYXRlcyApe1xyXG5cclxuXHR2YXIgZGF0ZXMgPSBbXTtcclxuXHR2YXIgc2VlbiA9IHt9O1xyXG5cclxuXHRpZiAoIEFycmF5LmlzQXJyYXkoIHNlbGVjdGVkX2RhdGVzICkgKSB7XHJcblx0XHRkYXRlcyA9IHNlbGVjdGVkX2RhdGVzO1xyXG5cdH0gZWxzZSB7XHJcblx0XHRkYXRlcyA9IFN0cmluZyggc2VsZWN0ZWRfZGF0ZXMgfHwgJycgKS5zcGxpdCggJywnICk7XHJcblx0fVxyXG5cclxuXHRkYXRlcyA9IGpRdWVyeS5tYXAoIGRhdGVzLCBmdW5jdGlvbiggZGF0ZSApe1xyXG5cdFx0ZGF0ZSA9IHdwYmNfYm9vX2xpc3RpbmdfX3RyaW1fdGV4dCggZGF0ZSApO1xyXG5cdFx0aWYgKCAhIGRhdGUgfHwgc2VlblsgZGF0ZSBdICkge1xyXG5cdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdH1cclxuXHRcdHNlZW5bIGRhdGUgXSA9IHRydWU7XHJcblx0XHRyZXR1cm4gZGF0ZTtcclxuXHR9ICk7XHJcblxyXG5cdHJldHVybiBkYXRlcztcclxufVxyXG5cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fc2V0X21vZGFsX2RheXNfc2VsZWN0X21vZGVfb3ZlcnJpZGUoIHJlc291cmNlX2lkLCBpc19mb3JjZWQgKXtcclxuXHR2YXIgJG1vZGFsID0galF1ZXJ5KCAnI3dwYmNfbW9kYWxfX2FkZF9ib29raW5nX19zZWN0aW9uJyApO1xyXG5cdHZhciBvcmlnaW5hbFZhbHVlO1xyXG5cclxuXHRpZiAoXHJcblx0XHQgICAhIGlzX2ZvcmNlZFxyXG5cdFx0fHwgISByZXNvdXJjZV9pZFxyXG5cdFx0fHwgJ3VuZGVmaW5lZCcgPT09IHR5cGVvZiBfd3BiY1xyXG5cdFx0fHwgJ2Z1bmN0aW9uJyAhPT0gdHlwZW9mIF93cGJjLmNhbGVuZGFyX19nZXRfcGFyYW1fdmFsdWVcclxuXHRcdHx8ICdmdW5jdGlvbicgIT09IHR5cGVvZiBfd3BiYy5jYWxlbmRhcl9fc2V0X3BhcmFtX3ZhbHVlXHJcblx0KSB7XHJcblx0XHRyZXR1cm47XHJcblx0fVxyXG5cclxuXHRpZiAoICd1bmRlZmluZWQnID09PSB0eXBlb2YgJG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctb3JpZ2luYWwtZGF5cy1zZWxlY3QtbW9kZScgKSApIHtcclxuXHRcdG9yaWdpbmFsVmFsdWUgPSBfd3BiYy5jYWxlbmRhcl9fZ2V0X3BhcmFtX3ZhbHVlKCByZXNvdXJjZV9pZCwgJ2RheXNfc2VsZWN0X21vZGUnICk7XHJcblx0XHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1vcmlnaW5hbC1kYXlzLXNlbGVjdC1tb2RlJywgU3RyaW5nKCBvcmlnaW5hbFZhbHVlIHx8ICcnICkgKTtcclxuXHRcdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLW9yaWdpbmFsLWRheXMtc2VsZWN0LXJlc291cmNlLWlkJywgU3RyaW5nKCByZXNvdXJjZV9pZCApICk7XHJcblx0fVxyXG5cclxuXHQkbW9kYWwub2ZmKCAnaGlkZGVuLndwYmMubW9kYWwud3BiY19hZGRfYm9va2luZ19kYXlzX3NlbGVjdF9tb2RlIGhpZGRlbi5icy5tb2RhbC53cGJjX2FkZF9ib29raW5nX2RheXNfc2VsZWN0X21vZGUnICkub24oXHJcblx0XHQnaGlkZGVuLndwYmMubW9kYWwud3BiY19hZGRfYm9va2luZ19kYXlzX3NlbGVjdF9tb2RlIGhpZGRlbi5icy5tb2RhbC53cGJjX2FkZF9ib29raW5nX2RheXNfc2VsZWN0X21vZGUnLFxyXG5cdFx0ZnVuY3Rpb24oKXtcclxuXHRcdFx0dmFyIHJlc3RvcmVSZXNvdXJjZUlkID0gcGFyc2VJbnQoICRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLW9yaWdpbmFsLWRheXMtc2VsZWN0LXJlc291cmNlLWlkJyApIHx8IDAsIDEwICk7XHJcblx0XHRcdHZhciByZXN0b3JlVmFsdWUgPSAkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1vcmlnaW5hbC1kYXlzLXNlbGVjdC1tb2RlJyApO1xyXG5cclxuXHRcdFx0aWYgKFxyXG5cdFx0XHRcdCAgIHJlc3RvcmVSZXNvdXJjZUlkXHJcblx0XHRcdFx0JiYgJ3VuZGVmaW5lZCcgIT09IHR5cGVvZiByZXN0b3JlVmFsdWVcclxuXHRcdFx0XHQmJiAndW5kZWZpbmVkJyAhPT0gdHlwZW9mIF93cGJjXHJcblx0XHRcdFx0JiYgJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mIF93cGJjLmNhbGVuZGFyX19zZXRfcGFyYW1fdmFsdWVcclxuXHRcdFx0KSB7XHJcblx0XHRcdFx0X3dwYmMuY2FsZW5kYXJfX3NldF9wYXJhbV92YWx1ZSggcmVzdG9yZVJlc291cmNlSWQsICdkYXlzX3NlbGVjdF9tb2RlJywgcmVzdG9yZVZhbHVlIHx8ICcnICk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdCRtb2RhbFxyXG5cdFx0XHRcdC5yZW1vdmVBdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLW9yaWdpbmFsLWRheXMtc2VsZWN0LW1vZGUnIClcclxuXHRcdFx0XHQucmVtb3ZlQXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1vcmlnaW5hbC1kYXlzLXNlbGVjdC1yZXNvdXJjZS1pZCcgKTtcclxuXHRcdH1cclxuXHQpO1xyXG59XHJcblxyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX195bWRfdG9fZGRtbXl5eXkoIHltZF9kYXRlICl7XHJcblx0dmFyIGRhdGVQYXJ0cyA9IFN0cmluZyggeW1kX2RhdGUgfHwgJycgKS5zcGxpdCggJy0nICk7XHJcblxyXG5cdGlmICggMyAhPT0gZGF0ZVBhcnRzLmxlbmd0aCApIHtcclxuXHRcdHJldHVybiAnJztcclxuXHR9XHJcblxyXG5cdHJldHVybiBkYXRlUGFydHNbMl0gKyAnLicgKyBkYXRlUGFydHNbMV0gKyAnLicgKyBkYXRlUGFydHNbMF07XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX3N5bmNfc2VsZWN0ZWRfZGF0ZXNfdG9fYm9va2luZ19mb3JtKCByZXNvdXJjZV9pZCwgc2VsZWN0ZWRfZGF0ZXMgKXtcclxuXHR2YXIgZm9ybWF0dGVkX2RhdGVzID0galF1ZXJ5Lm1hcCggc2VsZWN0ZWRfZGF0ZXMsIGZ1bmN0aW9uKCBkYXRlICl7XHJcblx0XHRyZXR1cm4gd3BiY19ib29fbGlzdGluZ19feW1kX3RvX2RkbW15eXl5KCBkYXRlICk7XHJcblx0fSApO1xyXG5cdHZhciBkYXRlVmFsdWUgPSBmb3JtYXR0ZWRfZGF0ZXMuam9pbiggJywgJyApO1xyXG5cclxuXHRqUXVlcnkoICcjZGF0ZV9ib29raW5nJyArIHJlc291cmNlX2lkICkudmFsKCBkYXRlVmFsdWUgKTtcclxuXHJcblx0aWYgKCAnZnVuY3Rpb24nID09PSB0eXBlb2Ygd3BiY19kaXNhYmxlX3RpbWVfZmllbGRzX2luX2Jvb2tpbmdfZm9ybSApIHtcclxuXHRcdHdwYmNfZGlzYWJsZV90aW1lX2ZpZWxkc19pbl9ib29raW5nX2Zvcm0oIHJlc291cmNlX2lkICk7XHJcblx0fVxyXG5cclxuXHRqUXVlcnkoICcuYm9va2luZ19mb3JtX2RpdicgKS50cmlnZ2VyKCAnZGF0ZV9zZWxlY3RlZCcsIFsgcmVzb3VyY2VfaWQsIGRhdGVWYWx1ZSwgc2VsZWN0ZWRfZGF0ZXMgXSApO1xyXG59XHJcblxyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19hdXRvX3NlbGVjdF9kYXRlc19pbl9jYWxlbmRhciggcmVzb3VyY2VfaWQsIHNlbGVjdGVkX2RhdGVzLCBpc19mb3JjZV9tdWx0aXBsZSApe1xyXG5cdHZhciBhdHRlbXB0cyA9IDA7XHJcblx0dmFyIG1heEF0dGVtcHRzID0gMTA7XHJcblx0dmFyIGV2ZW50TmFtZSA9ICd3cGJjX2NhbGVuZGFyX2FqeF9fbG9hZGVkX2RhdGEud3BiY19hZGRfYm9va2luZ19tb2RhbF9kYXRlJztcclxuXHR2YXIgYXBwbHlTZWxlY3Rpb247XHJcblxyXG5cdGlmIChcclxuXHRcdCAgICEgc2VsZWN0ZWRfZGF0ZXMubGVuZ3RoXHJcblx0XHR8fCAoICdmdW5jdGlvbicgIT09IHR5cGVvZiB3cGJjX2F1dG9fc2VsZWN0X2RhdGVzX2luX2NhbGVuZGFyIClcclxuXHQpIHtcclxuXHRcdHJldHVybjtcclxuXHR9XHJcblxyXG5cdGFwcGx5U2VsZWN0aW9uID0gZnVuY3Rpb24oKXtcclxuXHRcdHZhciBzZWxlY3RlZENvdW50O1xyXG5cclxuXHRcdGF0dGVtcHRzKys7XHJcblxyXG5cdFx0aWYgKFxyXG5cdFx0XHQgICBpc19mb3JjZV9tdWx0aXBsZVxyXG5cdFx0XHQmJiAoICd1bmRlZmluZWQnICE9PSB0eXBlb2YgX3dwYmMgKVxyXG5cdFx0XHQmJiAoICdmdW5jdGlvbicgPT09IHR5cGVvZiBfd3BiYy5jYWxlbmRhcl9fZ2V0X3BhcmFtX3ZhbHVlIClcclxuXHRcdFx0JiYgKCAnbXVsdGlwbGUnICE9PSBfd3BiYy5jYWxlbmRhcl9fZ2V0X3BhcmFtX3ZhbHVlKCByZXNvdXJjZV9pZCwgJ2RheXNfc2VsZWN0X21vZGUnICkgKVxyXG5cdFx0KSB7XHJcblx0XHRcdHdwYmNfYm9vX2xpc3RpbmdfX3NldF9tb2RhbF9kYXlzX3NlbGVjdF9tb2RlX292ZXJyaWRlKCByZXNvdXJjZV9pZCwgdHJ1ZSApO1xyXG5cdFx0XHRpZiAoICdmdW5jdGlvbicgPT09IHR5cGVvZiBfd3BiYy5jYWxlbmRhcl9fc2V0X3BhcmFtX3ZhbHVlICkge1xyXG5cdFx0XHRcdF93cGJjLmNhbGVuZGFyX19zZXRfcGFyYW1fdmFsdWUoIHJlc291cmNlX2lkLCAnZGF5c19zZWxlY3RfbW9kZScsICdtdWx0aXBsZScgKTtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cclxuXHRcdHNlbGVjdGVkQ291bnQgPSB3cGJjX2F1dG9fc2VsZWN0X2RhdGVzX2luX2NhbGVuZGFyKCByZXNvdXJjZV9pZCwgc2VsZWN0ZWRfZGF0ZXMgKTtcclxuXHRcdGlmICggc2VsZWN0ZWRDb3VudCA+PSBzZWxlY3RlZF9kYXRlcy5sZW5ndGggKSB7XHJcblx0XHRcdHdwYmNfYm9vX2xpc3RpbmdfX3N5bmNfc2VsZWN0ZWRfZGF0ZXNfdG9fYm9va2luZ19mb3JtKCByZXNvdXJjZV9pZCwgc2VsZWN0ZWRfZGF0ZXMgKTtcclxuXHRcdFx0alF1ZXJ5KCAnYm9keScgKS5vZmYoIGV2ZW50TmFtZSApO1xyXG5cdFx0XHRyZXR1cm4gdHJ1ZTtcclxuXHRcdH1cclxuXHJcblx0XHRyZXR1cm4gZmFsc2U7XHJcblx0fTtcclxuXHJcblx0alF1ZXJ5KCAnYm9keScgKS5vZmYoIGV2ZW50TmFtZSApLm9uKCBldmVudE5hbWUsIGZ1bmN0aW9uKCBldmVudCwgbG9hZGVkX3Jlc291cmNlX2lkICl7XHJcblx0XHRpZiAoIHBhcnNlSW50KCBsb2FkZWRfcmVzb3VyY2VfaWQsIDEwICkgPT09IHJlc291cmNlX2lkICkge1xyXG5cdFx0XHRhcHBseVNlbGVjdGlvbigpO1xyXG5cdFx0fVxyXG5cdH0gKTtcclxuXHJcblx0d2luZG93LnNldFRpbWVvdXQoIGZ1bmN0aW9uIHJldHJ5U2VsZWN0aW9uKCl7XHJcblx0XHRpZiAoIGFwcGx5U2VsZWN0aW9uKCkgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHRcdGlmICggYXR0ZW1wdHMgPCBtYXhBdHRlbXB0cyApIHtcclxuXHRcdFx0d2luZG93LnNldFRpbWVvdXQoIHJldHJ5U2VsZWN0aW9uLCAzMDAgKTtcclxuXHRcdH1cclxuXHR9LCAzMDAgKTtcclxufVxyXG5cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fc2hvdWxkX2ZvcmNlX3JlY3VycmVudF90aW1lKCBkYXRhLCBzZWxlY3RlZF9kYXRlcyApe1xyXG5cdHJldHVybiAoXHJcblx0XHQgICBkYXRhXHJcblx0XHQmJiAoIHNlbGVjdGVkX2RhdGVzIHx8IFtdICkubGVuZ3RoID4gMVxyXG5cdFx0JiYgISEgcGFyc2VJbnQoIGRhdGEudGltZV9vdmVycmlkZV9lbmFibGVkIHx8IDAsIDEwIClcclxuXHRcdCYmICd0aW1lc19hdmFpbGFiaWxpdHknID09PSBTdHJpbmcoIGRhdGEudGltZV9vdmVycmlkZV9zb3VyY2UgfHwgJycgKVxyXG5cdCk7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX3NldF9tb2RhbF9yZWN1cnJlbnRfdGltZV9vdmVycmlkZSggcmVzb3VyY2VfaWQsIGlzX2ZvcmNlZCApe1xyXG5cdHZhciAkbW9kYWwgPSBqUXVlcnkoICcjd3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX3NlY3Rpb24nICk7XHJcblx0dmFyIG9yaWdpbmFsVmFsdWU7XHJcblxyXG5cdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLWZvcmNlLXJlY3VycmVudC10aW1lJywgaXNfZm9yY2VkID8gJzEnIDogJzAnICk7XHJcblxyXG5cdGlmIChcclxuXHRcdCAgICEgaXNfZm9yY2VkXHJcblx0XHR8fCAhIHJlc291cmNlX2lkXHJcblx0XHR8fCAndW5kZWZpbmVkJyA9PT0gdHlwZW9mIF93cGJjXHJcblx0XHR8fCAnZnVuY3Rpb24nICE9PSB0eXBlb2YgX3dwYmMuY2FsZW5kYXJfX2dldF9wYXJhbV92YWx1ZVxyXG5cdFx0fHwgJ2Z1bmN0aW9uJyAhPT0gdHlwZW9mIF93cGJjLmNhbGVuZGFyX19zZXRfcGFyYW1fdmFsdWVcclxuXHQpIHtcclxuXHRcdHJldHVybjtcclxuXHR9XHJcblxyXG5cdGlmICggJ3VuZGVmaW5lZCcgPT09IHR5cGVvZiAkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1vcmlnaW5hbC1yZWN1cnJlbnQtdGltZScgKSApIHtcclxuXHRcdG9yaWdpbmFsVmFsdWUgPSBfd3BiYy5jYWxlbmRhcl9fZ2V0X3BhcmFtX3ZhbHVlKCByZXNvdXJjZV9pZCwgJ2Jvb2tpbmdfcmVjdXJyZW50X3RpbWUnICk7XHJcblx0XHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1vcmlnaW5hbC1yZWN1cnJlbnQtdGltZScsIFN0cmluZyggb3JpZ2luYWxWYWx1ZSB8fCAnJyApICk7XHJcblx0XHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1vcmlnaW5hbC1yZWN1cnJlbnQtcmVzb3VyY2UtaWQnLCBTdHJpbmcoIHJlc291cmNlX2lkICkgKTtcclxuXHR9XHJcblxyXG5cdF93cGJjLmNhbGVuZGFyX19zZXRfcGFyYW1fdmFsdWUoIHJlc291cmNlX2lkLCAnYm9va2luZ19yZWN1cnJlbnRfdGltZScsICdPbicgKTtcclxuXHJcblx0JG1vZGFsLm9mZiggJ2hpZGRlbi53cGJjLm1vZGFsLndwYmNfYWRkX2Jvb2tpbmdfcmVjdXJyZW50X3RpbWUgaGlkZGVuLmJzLm1vZGFsLndwYmNfYWRkX2Jvb2tpbmdfcmVjdXJyZW50X3RpbWUnICkub24oXHJcblx0XHQnaGlkZGVuLndwYmMubW9kYWwud3BiY19hZGRfYm9va2luZ19yZWN1cnJlbnRfdGltZSBoaWRkZW4uYnMubW9kYWwud3BiY19hZGRfYm9va2luZ19yZWN1cnJlbnRfdGltZScsXHJcblx0XHRmdW5jdGlvbigpe1xyXG5cdFx0XHR2YXIgcmVzdG9yZVJlc291cmNlSWQgPSBwYXJzZUludCggJG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctb3JpZ2luYWwtcmVjdXJyZW50LXJlc291cmNlLWlkJyApIHx8IDAsIDEwICk7XHJcblx0XHRcdHZhciByZXN0b3JlVmFsdWUgPSAkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1vcmlnaW5hbC1yZWN1cnJlbnQtdGltZScgKTtcclxuXHJcblx0XHRcdGlmIChcclxuXHRcdFx0XHQgICByZXN0b3JlUmVzb3VyY2VJZFxyXG5cdFx0XHRcdCYmICd1bmRlZmluZWQnICE9PSB0eXBlb2YgcmVzdG9yZVZhbHVlXHJcblx0XHRcdFx0JiYgJ3VuZGVmaW5lZCcgIT09IHR5cGVvZiBfd3BiY1xyXG5cdFx0XHRcdCYmICdmdW5jdGlvbicgPT09IHR5cGVvZiBfd3BiYy5jYWxlbmRhcl9fc2V0X3BhcmFtX3ZhbHVlXHJcblx0XHRcdCkge1xyXG5cdFx0XHRcdF93cGJjLmNhbGVuZGFyX19zZXRfcGFyYW1fdmFsdWUoIHJlc3RvcmVSZXNvdXJjZUlkLCAnYm9va2luZ19yZWN1cnJlbnRfdGltZScsIHJlc3RvcmVWYWx1ZSB8fCAnT2ZmJyApO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQkbW9kYWxcclxuXHRcdFx0XHQucmVtb3ZlQXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1vcmlnaW5hbC1yZWN1cnJlbnQtdGltZScgKVxyXG5cdFx0XHRcdC5yZW1vdmVBdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLW9yaWdpbmFsLXJlY3VycmVudC1yZXNvdXJjZS1pZCcgKVxyXG5cdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLWZvcmNlLXJlY3VycmVudC10aW1lJywgJzAnICk7XHJcblx0XHR9XHJcblx0KTtcclxufVxyXG5cclxuLyoqXHJcbiAqIEdldCBib29raW5nIGZvcm0gdGltZSBmaWVsZHMgdGhhdCBjYW4gY29uZmxpY3Qgd2l0aCBhIHRpbWVsaW5lIG92ZXJyaWRlLlxyXG4gKlxyXG4gKiBAcGFyYW0ge09iamVjdH0gJGZvcm0gQm9va2luZyBmb3JtIGpRdWVyeSBvYmplY3QuXHJcbiAqIEBwYXJhbSB7bnVtYmVyfSByZXNvdXJjZV9pZCBCb29raW5nIHJlc291cmNlIElELlxyXG4gKiBAcmV0dXJucyB7T2JqZWN0fSBqUXVlcnkgY29sbGVjdGlvbi5cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX2dldF9hZGRfYm9va2luZ19tb2RhbF90aW1lX2ZpZWxkcyggJGZvcm0sIHJlc291cmNlX2lkICl7XHJcblxyXG5cdHZhciBzZWxlY3RvciA9IFtcclxuXHRcdCdzZWxlY3RbbmFtZT1cInJhbmdldGltZScgKyByZXNvdXJjZV9pZCArICdcIl0nLFxyXG5cdFx0J3NlbGVjdFtuYW1lPVwicmFuZ2V0aW1lJyArIHJlc291cmNlX2lkICsgJ1tdXCJdJyxcclxuXHRcdCdzZWxlY3RbbmFtZT1cInN0YXJ0dGltZScgKyByZXNvdXJjZV9pZCArICdcIl0nLFxyXG5cdFx0J3NlbGVjdFtuYW1lPVwic3RhcnR0aW1lJyArIHJlc291cmNlX2lkICsgJ1tdXCJdJyxcclxuXHRcdCdzZWxlY3RbbmFtZT1cImVuZHRpbWUnICsgcmVzb3VyY2VfaWQgKyAnXCJdJyxcclxuXHRcdCdzZWxlY3RbbmFtZT1cImVuZHRpbWUnICsgcmVzb3VyY2VfaWQgKyAnW11cIl0nLFxyXG5cdFx0J3NlbGVjdFtuYW1lPVwiZHVyYXRpb250aW1lJyArIHJlc291cmNlX2lkICsgJ1wiXScsXHJcblx0XHQnc2VsZWN0W25hbWU9XCJkdXJhdGlvbnRpbWUnICsgcmVzb3VyY2VfaWQgKyAnW11cIl0nLFxyXG5cdFx0J2lucHV0W25hbWU9XCJzdGFydHRpbWUnICsgcmVzb3VyY2VfaWQgKyAnXCJdJyxcclxuXHRcdCdpbnB1dFtuYW1lPVwiZW5kdGltZScgKyByZXNvdXJjZV9pZCArICdcIl0nXHJcblx0XS5qb2luKCAnLCAnICk7XHJcblxyXG5cdHJldHVybiAkZm9ybS5maW5kKCBzZWxlY3RvciApLmZpbHRlciggZnVuY3Rpb24oKXtcclxuXHRcdHZhciAkZmllbGQgPSBqUXVlcnkoIHRoaXMgKTtcclxuXHJcblx0XHRpZiAoICRmaWVsZC5jbG9zZXN0KCAnLndwYmNfYWRkX2Jvb2tpbmdfbW9kYWxfX3NlbGVjdGVkX3RpbWVfZmllbGRzJyApLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggJ2lucHV0JyA9PT0gdGhpcy50YWdOYW1lLnRvTG93ZXJDYXNlKCkgJiYgJ2hpZGRlbicgPT09IFN0cmluZyggJGZpZWxkLmF0dHIoICd0eXBlJyApIHx8ICcnICkudG9Mb3dlckNhc2UoKSApIHtcclxuXHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0fVxyXG5cclxuXHRcdHJldHVybiB0cnVlO1xyXG5cdH0gKTtcclxufVxyXG5cclxuLyoqXHJcbiAqIFNlbGVjdCBtYXRjaGluZyBvcHRpb24gaW4gYSB0aW1lIHNlbGVjdCB3aXRob3V0IGZvcmNpbmcgZGlzYWJsZWQgY2hvaWNlcy5cclxuICpcclxuICogQHBhcmFtIHtPYmplY3R9ICRzZWxlY3QgU2VsZWN0IGVsZW1lbnQuXHJcbiAqIEBwYXJhbSB7QXJyYXl9IGV4cGVjdGVkX3ZhbHVlcyBBY2NlcHRhYmxlIHZhbHVlcy5cclxuICogQHJldHVybnMge2Jvb2xlYW59XHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19zZWxlY3RfdGltZV9vcHRpb24oICRzZWxlY3QsIGV4cGVjdGVkX3ZhbHVlcyApe1xyXG5cclxuXHR2YXIgZGlkX3NlbGVjdCA9IGZhbHNlO1xyXG5cdHZhciBub3JtYWxpemVkX2V4cGVjdGVkID0gW107XHJcblxyXG5cdGpRdWVyeS5lYWNoKCBleHBlY3RlZF92YWx1ZXMsIGZ1bmN0aW9uKCBpbmRleCwgdmFsdWUgKXtcclxuXHRcdG5vcm1hbGl6ZWRfZXhwZWN0ZWQucHVzaCggd3BiY19ib29fbGlzdGluZ19fbm9ybWFsaXplX3RpbWVfdmFsdWUoIHZhbHVlICkgKTtcclxuXHR9ICk7XHJcblxyXG5cdCRzZWxlY3QuZmluZCggJ29wdGlvbicgKS5lYWNoKCBmdW5jdGlvbigpe1xyXG5cdFx0dmFyICRvcHRpb24gPSBqUXVlcnkoIHRoaXMgKTtcclxuXHRcdHZhciBvcHRpb25fdmFsdWUgPSB3cGJjX2Jvb19saXN0aW5nX19ub3JtYWxpemVfdGltZV92YWx1ZSggJG9wdGlvbi52YWwoKSApO1xyXG5cclxuXHRcdGlmICggLTEgPT09IGpRdWVyeS5pbkFycmF5KCBvcHRpb25fdmFsdWUsIG5vcm1hbGl6ZWRfZXhwZWN0ZWQgKSB8fCAkb3B0aW9uLnByb3AoICdkaXNhYmxlZCcgKSApIHtcclxuXHRcdFx0cmV0dXJuIHRydWU7XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCAkc2VsZWN0LnByb3AoICdtdWx0aXBsZScgKSApIHtcclxuXHRcdFx0JG9wdGlvbi5wcm9wKCAnc2VsZWN0ZWQnLCB0cnVlICk7XHJcblx0XHR9IGVsc2Uge1xyXG5cdFx0XHQkc2VsZWN0LnZhbCggJG9wdGlvbi52YWwoKSApO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRzZWxlY3QudHJpZ2dlciggJ2NoYW5nZScgKTtcclxuXHRcdGRpZF9zZWxlY3QgPSB0cnVlO1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH0gKTtcclxuXHJcblx0cmV0dXJuIGRpZF9zZWxlY3Q7XHJcbn1cclxuXHJcbi8qKlxyXG4gKiBDaGVjayB3aGV0aGVyIHRoZSByZW5kZXJlZCBib29raW5nIGZvcm0gYWxyZWFkeSBoYXMgdXNlci1mYWNpbmcgdGltZSBmaWVsZHMuXHJcbiAqXHJcbiAqIEBwYXJhbSB7T2JqZWN0fSAkZm9ybSBCb29raW5nIGZvcm0galF1ZXJ5IG9iamVjdC5cclxuICogQHBhcmFtIHtudW1iZXJ9IHJlc291cmNlX2lkIEJvb2tpbmcgcmVzb3VyY2UgSUQuXHJcbiAqIEByZXR1cm5zIHtib29sZWFufVxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19faGFzX2FkZF9ib29raW5nX21vZGFsX3RpbWVfZmllbGRzKCAkZm9ybSwgcmVzb3VyY2VfaWQgKXtcclxuXHJcblx0cmV0dXJuIHdwYmNfYm9vX2xpc3RpbmdfX2dldF9hZGRfYm9va2luZ19tb2RhbF90aW1lX2ZpZWxkcyggJGZvcm0sIHJlc291cmNlX2lkICkubGVuZ3RoID4gMDtcclxufVxyXG5cclxuLyoqXHJcbiAqIEFkZCB2aXNpYmxlIHJlYWQtb25seSBzdGFydC9lbmQgdGltZSBmaWVsZHMgd2hlbiB0aGUgc2VsZWN0ZWQgYm9va2luZyBmb3JtIGhhcyBubyB0aW1lIGNvbnRyb2xzLlxyXG4gKlxyXG4gKiBAcGFyYW0ge09iamVjdH0gJGZvcm0gQm9va2luZyBmb3JtIGpRdWVyeSBvYmplY3QuXHJcbiAqIEBwYXJhbSB7bnVtYmVyfSByZXNvdXJjZV9pZCBCb29raW5nIHJlc291cmNlIElELlxyXG4gKiBAcGFyYW0ge3N0cmluZ30gc3RhcnRfdGltZSBTdGFydCB0aW1lIGluIDI0aCBmb3JtYXQuXHJcbiAqIEBwYXJhbSB7c3RyaW5nfSBlbmRfdGltZSBFbmQgdGltZSBpbiAyNGggZm9ybWF0LlxyXG4gKiBAcmV0dXJucyB7Ym9vbGVhbn1cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX2Vuc3VyZV9hZGRfYm9va2luZ19tb2RhbF9zZWxlY3RlZF90aW1lX2ZpZWxkcyggJGZvcm0sIHJlc291cmNlX2lkLCBzdGFydF90aW1lLCBlbmRfdGltZSApe1xyXG5cclxuXHR2YXIgJHdyYXAgPSAkZm9ybS5maW5kKCAnLndwYmNfYWRkX2Jvb2tpbmdfbW9kYWxfX3NlbGVjdGVkX3RpbWVfZmllbGRzJyApO1xyXG5cdHZhciBodG1sO1xyXG5cdHZhciAkaW5zZXJ0X2JlZm9yZTtcclxuXHJcblx0aWYgKCAhIHN0YXJ0X3RpbWUgfHwgISBlbmRfdGltZSApIHtcclxuXHRcdHJldHVybiBmYWxzZTtcclxuXHR9XHJcblxyXG5cdGlmICggISAkd3JhcC5sZW5ndGggKSB7XHJcblx0XHRodG1sID0gJzxkaXYgY2xhc3M9XCJ3cGJjX2FkZF9ib29raW5nX21vZGFsX19zZWxlY3RlZF90aW1lX2ZpZWxkc1wiIHN0eWxlPVwibWFyZ2luOjEycHggMDtwYWRkaW5nOjEycHg7Ym9yZGVyOjFweCBzb2xpZCAjZGNkY2RlO2JhY2tncm91bmQ6I2Y2ZjdmNztib3JkZXItcmFkaXVzOjRweDtcIj4nXHJcblx0XHRcdCsgJzxkaXYgc3R5bGU9XCJmb250LXdlaWdodDo2MDA7bWFyZ2luLWJvdHRvbTo4cHg7XCI+U2VsZWN0ZWQgdGltZWxpbmUgaW50ZXJ2YWw8L2Rpdj4nXHJcblx0XHRcdCsgJzxkaXYgc3R5bGU9XCJkaXNwbGF5OmZsZXg7Z2FwOjEwcHg7ZmxleC13cmFwOndyYXA7YWxpZ24taXRlbXM6ZmxleC1lbmQ7XCI+J1xyXG5cdFx0XHQrICc8bGFiZWwgc3R5bGU9XCJkaXNwbGF5OmZsZXg7ZmxleC1kaXJlY3Rpb246Y29sdW1uO2dhcDo0cHg7bWluLXdpZHRoOjEyMHB4O1wiPidcclxuXHRcdFx0KyAnPHNwYW4+U3RhcnQgdGltZTwvc3Bhbj4nXHJcblx0XHRcdCsgJzxpbnB1dCB0eXBlPVwidGV4dFwiIGNsYXNzPVwid3BiY191aV9jb250cm9sIHdwYmNfdWlfdGV4dFwiIG5hbWU9XCJzdGFydHRpbWUnICsgcmVzb3VyY2VfaWQgKyAnXCIgdmFsdWU9XCJcIiByZWFkb25seT1cInJlYWRvbmx5XCIgLz4nXHJcblx0XHRcdCsgJzwvbGFiZWw+J1xyXG5cdFx0XHQrICc8bGFiZWwgc3R5bGU9XCJkaXNwbGF5OmZsZXg7ZmxleC1kaXJlY3Rpb246Y29sdW1uO2dhcDo0cHg7bWluLXdpZHRoOjEyMHB4O1wiPidcclxuXHRcdFx0KyAnPHNwYW4+RW5kIHRpbWU8L3NwYW4+J1xyXG5cdFx0XHQrICc8aW5wdXQgdHlwZT1cInRleHRcIiBjbGFzcz1cIndwYmNfdWlfY29udHJvbCB3cGJjX3VpX3RleHRcIiBuYW1lPVwiZW5kdGltZScgKyByZXNvdXJjZV9pZCArICdcIiB2YWx1ZT1cIlwiIHJlYWRvbmx5PVwicmVhZG9ubHlcIiAvPidcclxuXHRcdFx0KyAnPC9sYWJlbD4nXHJcblx0XHRcdCsgJzwvZGl2PidcclxuXHRcdFx0KyAnPC9kaXY+JztcclxuXHJcblx0XHQkd3JhcCA9IGpRdWVyeSggaHRtbCApO1xyXG5cdFx0JGluc2VydF9iZWZvcmUgPSAkZm9ybS5maW5kKCAnI2JrX3R5cGUnICsgcmVzb3VyY2VfaWQgKS5maXJzdCgpO1xyXG5cclxuXHRcdGlmICggJGluc2VydF9iZWZvcmUubGVuZ3RoICkge1xyXG5cdFx0XHQkaW5zZXJ0X2JlZm9yZS5iZWZvcmUoICR3cmFwICk7XHJcblx0XHR9IGVsc2Uge1xyXG5cdFx0XHQkZm9ybS5maW5kKCAnI2Jvb2tpbmdfZm9ybV9kaXYnICsgcmVzb3VyY2VfaWQgKS5hcHBlbmQoICR3cmFwICk7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHQkd3JhcC5maW5kKCAnaW5wdXRbbmFtZT1cInN0YXJ0dGltZScgKyByZXNvdXJjZV9pZCArICdcIl0nICkudmFsKCBzdGFydF90aW1lICkudHJpZ2dlciggJ2lucHV0JyApLnRyaWdnZXIoICdjaGFuZ2UnICk7XHJcblx0JHdyYXAuZmluZCggJ2lucHV0W25hbWU9XCJlbmR0aW1lJyArIHJlc291cmNlX2lkICsgJ1wiXScgKS52YWwoIGVuZF90aW1lICkudHJpZ2dlciggJ2lucHV0JyApLnRyaWdnZXIoICdjaGFuZ2UnICk7XHJcblxyXG5cdHJldHVybiB0cnVlO1xyXG59XHJcblxyXG4vKipcclxuICogQWRkL3VwZGF0ZSB0aGUgZXhwbGljaXQgdGltZWxpbmUgaW50ZXJ2YWwgb3ZlcnJpZGUgcGFuZWwuXHJcbiAqXHJcbiAqIEBwYXJhbSB7T2JqZWN0fSAkZm9ybSBCb29raW5nIGZvcm0galF1ZXJ5IG9iamVjdC5cclxuICogQHBhcmFtIHtudW1iZXJ9IHJlc291cmNlX2lkIEJvb2tpbmcgcmVzb3VyY2UgSUQuXHJcbiAqIEBwYXJhbSB7T2JqZWN0fSBkYXRhIE1vZGFsIGNvbnRleHQuXHJcbiAqIEByZXR1cm5zIHtib29sZWFufVxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fZW5zdXJlX2FkZF9ib29raW5nX21vZGFsX3RpbWVfb3ZlcnJpZGVfcGFuZWwoICRmb3JtLCByZXNvdXJjZV9pZCwgZGF0YSApe1xyXG5cclxuXHR2YXIgc2VsZWN0ZWRfdGltZSA9ICggZGF0YSAmJiBkYXRhLnNlbGVjdGVkX3RpbWUgKSA/IGRhdGEuc2VsZWN0ZWRfdGltZSA6ICcnO1xyXG5cdHZhciBwYXJzZWRfdGltZSA9IHdwYmNfYm9vX2xpc3RpbmdfX3BhcnNlX3NlbGVjdGVkX3RpbWVfcmFuZ2UoIHNlbGVjdGVkX3RpbWUgKTtcclxuXHR2YXIgc3RhcnRfdGltZSA9ICggZGF0YSAmJiBkYXRhLnRpbWVfb3ZlcnJpZGVfc3RhcnQgKSA/IGRhdGEudGltZV9vdmVycmlkZV9zdGFydCA6IHBhcnNlZF90aW1lLnN0YXJ0X3RpbWU7XHJcblx0dmFyIGVuZF90aW1lID0gKCBkYXRhICYmIGRhdGEudGltZV9vdmVycmlkZV9lbmQgKSA/IGRhdGEudGltZV9vdmVycmlkZV9lbmQgOiBwYXJzZWRfdGltZS5lbmRfdGltZTtcclxuXHR2YXIgJG1vZGFsID0galF1ZXJ5KCAnI3dwYmNfbW9kYWxfX2FkZF9ib29raW5nX19zZWN0aW9uJyApO1xyXG5cdHZhciAkZm9vdGVyX3Nsb3QgPSAkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1mb290ZXJdJyApLmZpcnN0KCk7XHJcblx0dmFyIHRvZ2dsZV9pZCA9ICd3cGJjX21vZGFsX19hZGRfYm9va2luZ19fdGltZV9vdmVycmlkZV9lbmFibGVkJztcclxuXHR2YXIgJHdyYXAgPSAkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1wYW5lbF0nICkuZmlyc3QoKTtcclxuXHR2YXIgaHRtbDtcclxuXHJcblx0aWYgKCAhIHN0YXJ0X3RpbWUgfHwgISBlbmRfdGltZSApIHtcclxuXHRcdHJldHVybiBmYWxzZTtcclxuXHR9XHJcblxyXG5cdGlmICggISAkd3JhcC5sZW5ndGggKSB7XHJcblx0XHRodG1sID0gJzxkaXYgY2xhc3M9XCJ3cGJjX2FkZF9ib29raW5nX21vZGFsX19zZWxlY3RlZF90aW1lX2ZpZWxkcyB3cGJjX2FkZF9ib29raW5nX21vZGFsX190aW1lX292ZXJyaWRlXCIgZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtcGFuZWw9XCIxXCI+J1xyXG5cdFx0XHQrICc8c3BhbiBjbGFzcz1cIndwYmNfdWlfX3RvZ2dsZSB3cGJjX2FkZF9ib29raW5nX21vZGFsX190aW1lX292ZXJyaWRlX3RvZ2dsZVwiPidcclxuXHRcdFx0KyAnPGlucHV0IHR5cGU9XCJjaGVja2JveFwiIGlkPVwiJyArIHRvZ2dsZV9pZCArICdcIiB2YWx1ZT1cIjFcIiBjbGFzcz1cIndwYmNfdWlfY2hlY2tib3hcIiBkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1lbmFibGVkPVwiMVwiIGRhdGEtd3BiYy1ib29raW5nLXN1Ym1pdC1pZ25vcmU9XCIxXCIgY2hlY2tlZD1cImNoZWNrZWRcIiBhdXRvY29tcGxldGU9XCJvZmZcIiAvPidcclxuXHRcdFx0KyAnPGxhYmVsIGNsYXNzPVwid3BiY191aV9fdG9nZ2xlX2ljb24gdG9vbHRpcF90b3BcIiBmb3I9XCInICsgdG9nZ2xlX2lkICsgJ1wiIGRhdGEtb3JpZ2luYWwtdGl0bGU9XCJVc2Ugc2VsZWN0ZWQgdGltZWxpbmUgaW50ZXJ2YWxcIj48L2xhYmVsPidcclxuXHRcdFx0KyAnPGxhYmVsIGZvcj1cIicgKyB0b2dnbGVfaWQgKyAnXCIgY2xhc3M9XCJ3cGJjX3VpX2NvbnRyb2xfbGFiZWwgd3BiY191aV9fdG9nZ2xlX2xhYmVsXCI+VXNlIHNlbGVjdGVkIHRpbWVsaW5lIGludGVydmFsPC9sYWJlbD4nXHJcblx0XHRcdCsgJzxpIGNsYXNzPVwid3BiY19oZWxwX3Rvb2x0aXBcIj48L2k+J1xyXG5cdFx0XHQrICc8L3NwYW4+J1xyXG5cdFx0XHQrICc8ZGl2IGNsYXNzPVwid3BiY19hZGRfYm9va2luZ19tb2RhbF9fdGltZV9vdmVycmlkZV9maWVsZHNcIj4nXHJcblx0XHRcdCsgJzxsYWJlbD48c3Bhbj5TdGFydCB0aW1lPC9zcGFuPjxpbnB1dCB0eXBlPVwidGV4dFwiIGNsYXNzPVwid3BiY191aV9jb250cm9sIHdwYmNfdWlfdGV4dFwiIG5hbWU9XCJzdGFydHRpbWUnICsgcmVzb3VyY2VfaWQgKyAnXCIgdmFsdWU9XCJcIiByZWFkb25seT1cInJlYWRvbmx5XCIgZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtZmllbGQ9XCJzdGFydFwiIC8+PC9sYWJlbD4nXHJcblx0XHRcdCsgJzxsYWJlbD48c3Bhbj5FbmQgdGltZTwvc3Bhbj48aW5wdXQgdHlwZT1cInRleHRcIiBjbGFzcz1cIndwYmNfdWlfY29udHJvbCB3cGJjX3VpX3RleHRcIiBuYW1lPVwiZW5kdGltZScgKyByZXNvdXJjZV9pZCArICdcIiB2YWx1ZT1cIlwiIHJlYWRvbmx5PVwicmVhZG9ubHlcIiBkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1maWVsZD1cImVuZFwiIC8+PC9sYWJlbD4nXHJcblx0XHRcdCsgJzwvZGl2PidcclxuXHRcdFx0KyAnPGRpdiBjbGFzcz1cIndwYmNfYWRkX2Jvb2tpbmdfbW9kYWxfX3RpbWVfb3ZlcnJpZGVfbm90ZVwiPkZvcm0gdGltZSBmaWVsZHMgYXJlIGlnbm9yZWQgd2hpbGUgZW5hYmxlZC48L2Rpdj4nXHJcblx0XHRcdCsgJzwvZGl2Pic7XHJcblxyXG5cdFx0JHdyYXAgPSBqUXVlcnkoIGh0bWwgKTtcclxuXHJcblx0XHRpZiAoICRmb290ZXJfc2xvdC5sZW5ndGggKSB7XHJcblx0XHRcdCRmb290ZXJfc2xvdC5odG1sKCAkd3JhcCApO1xyXG5cdFx0fSBlbHNlIHtcclxuXHRcdFx0JG1vZGFsLmZpbmQoICcubW9kYWwtZm9vdGVyJyApLnByZXBlbmQoICR3cmFwICk7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHQkd3JhcC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtc291cmNlJywgKCBkYXRhICYmIGRhdGEudGltZV9vdmVycmlkZV9zb3VyY2UgKSA/IGRhdGEudGltZV9vdmVycmlkZV9zb3VyY2UgOiAnJyApO1xyXG5cdCR3cmFwLmZpbmQoICdbZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtZmllbGQ9XCJzdGFydFwiXScgKS5hdHRyKCAnbmFtZScsICdzdGFydHRpbWUnICsgcmVzb3VyY2VfaWQgKS52YWwoIHN0YXJ0X3RpbWUgKS50cmlnZ2VyKCAnaW5wdXQnICkudHJpZ2dlciggJ2NoYW5nZScgKTtcclxuXHQkd3JhcC5maW5kKCAnW2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLWZpZWxkPVwiZW5kXCJdJyApLmF0dHIoICduYW1lJywgJ2VuZHRpbWUnICsgcmVzb3VyY2VfaWQgKS52YWwoIGVuZF90aW1lICkudHJpZ2dlciggJ2lucHV0JyApLnRyaWdnZXIoICdjaGFuZ2UnICk7XHJcblx0JHdyYXAuZmluZCggJ1tkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1lbmFibGVkXScgKS5wcm9wKCAnY2hlY2tlZCcsICEgZGF0YSB8fCAoICcwJyAhPT0gU3RyaW5nKCBkYXRhLnRpbWVfb3ZlcnJpZGVfZW5hYmxlZCB8fCAnMScgKSApICk7XHJcblxyXG5cdHdwYmNfYm9vX2xpc3RpbmdfX2FwcGx5X2FkZF9ib29raW5nX21vZGFsX3RpbWVfb3ZlcnJpZGVfc3RhdGUoICRmb3JtLCByZXNvdXJjZV9pZCApO1xyXG5cclxuXHRyZXR1cm4gdHJ1ZTtcclxufVxyXG5cclxuLyoqXHJcbiAqIEVuYWJsZS9kaXNhYmxlIHRoZSB0aW1lbGluZSBpbnRlcnZhbCBvdmVycmlkZSBhbmQgbWFyayBjb25mbGljdGluZyBmb3JtIGZpZWxkcy5cclxuICpcclxuICogQHBhcmFtIHtPYmplY3R9ICRmb3JtIEJvb2tpbmcgZm9ybSBqUXVlcnkgb2JqZWN0LlxyXG4gKiBAcGFyYW0ge251bWJlcn0gcmVzb3VyY2VfaWQgQm9va2luZyByZXNvdXJjZSBJRC5cclxuICogQHJldHVybnMge2Jvb2xlYW59XHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19hcHBseV9hZGRfYm9va2luZ19tb2RhbF90aW1lX292ZXJyaWRlX3N0YXRlKCAkZm9ybSwgcmVzb3VyY2VfaWQgKXtcclxuXHJcblx0dmFyICRtb2RhbCA9IGpRdWVyeSggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fc2VjdGlvbicgKTtcclxuXHR2YXIgJHdyYXAgPSAkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1wYW5lbF0nICkuZmlyc3QoKTtcclxuXHR2YXIgJGVuYWJsZWQgPSAkd3JhcC5maW5kKCAnW2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLWVuYWJsZWRdJyApLmZpcnN0KCk7XHJcblx0dmFyIGlzX2VuYWJsZWQgPSAkZW5hYmxlZC5sZW5ndGggPyAkZW5hYmxlZC5pcyggJzpjaGVja2VkJyApIDogZmFsc2U7XHJcblx0dmFyICRvdmVycmlkZV9maWVsZHMgPSAkd3JhcC5maW5kKCAnW2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLWZpZWxkXScgKTtcclxuXHR2YXIgJGZvcm1fdGltZV9maWVsZHMgPSB3cGJjX2Jvb19saXN0aW5nX19nZXRfYWRkX2Jvb2tpbmdfbW9kYWxfdGltZV9maWVsZHMoICRmb3JtLCByZXNvdXJjZV9pZCApO1xyXG5cclxuXHRpZiAoICEgJHdyYXAubGVuZ3RoICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0JHdyYXAudG9nZ2xlQ2xhc3MoICdpcy1lbmFibGVkJywgaXNfZW5hYmxlZCApO1xyXG5cdCRvdmVycmlkZV9maWVsZHMuYXR0ciggJ2RhdGEtd3BiYy1ib29raW5nLXN1Ym1pdC1pZ25vcmUnLCBpc19lbmFibGVkID8gJzAnIDogJzEnICk7XHJcblxyXG5cdCRmb3JtX3RpbWVfZmllbGRzLmVhY2goIGZ1bmN0aW9uKCl7XHJcblx0XHR2YXIgJGZpZWxkID0galF1ZXJ5KCB0aGlzICk7XHJcblxyXG5cdFx0aWYgKCBpc19lbmFibGVkICkge1xyXG5cdFx0XHRpZiAoICd1bmRlZmluZWQnID09PSB0eXBlb2YgJGZpZWxkLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1vcmlnaW5hbC1kaXNhYmxlZCcgKSApIHtcclxuXHRcdFx0XHQkZmllbGQuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLW9yaWdpbmFsLWRpc2FibGVkJywgJGZpZWxkLnByb3AoICdkaXNhYmxlZCcgKSA/ICcxJyA6ICcwJyApO1xyXG5cdFx0XHR9XHJcblx0XHRcdCRmaWVsZFxyXG5cdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLWJvb2tpbmctc3VibWl0LWlnbm9yZScsICcxJyApXHJcblx0XHRcdFx0LnByb3AoICdkaXNhYmxlZCcsIHRydWUgKVxyXG5cdFx0XHRcdC5hZGRDbGFzcyggJ3dwYmNfYWRkX2Jvb2tpbmdfbW9kYWxfX3RpbWVfZmllbGRfb3ZlcnJpZGRlbicgKTtcclxuXHRcdH0gZWxzZSB7XHJcblx0XHRcdCRmaWVsZFxyXG5cdFx0XHRcdC5yZW1vdmVBdHRyKCAnZGF0YS13cGJjLWJvb2tpbmctc3VibWl0LWlnbm9yZScgKVxyXG5cdFx0XHRcdC5wcm9wKCAnZGlzYWJsZWQnLCAnMScgPT09ICRmaWVsZC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtb3JpZ2luYWwtZGlzYWJsZWQnICkgKVxyXG5cdFx0XHRcdC5yZW1vdmVBdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtb3JpZ2luYWwtZGlzYWJsZWQnIClcclxuXHRcdFx0XHQucmVtb3ZlQ2xhc3MoICd3cGJjX2FkZF9ib29raW5nX21vZGFsX190aW1lX2ZpZWxkX292ZXJyaWRkZW4nICk7XHJcblx0XHR9XHJcblx0fSApO1xyXG5cclxuXHRyZXR1cm4gaXNfZW5hYmxlZDtcclxufVxyXG5cclxuLyoqXHJcbiAqIEFwcGx5IGEgcHJlc2VsZWN0ZWQgdGltZSByYW5nZSB0byB0aGUgcmVuZGVyZWQgQWRkIEJvb2tpbmcgZm9ybS5cclxuICpcclxuICogQHBhcmFtIHtudW1iZXJ9IHJlc291cmNlX2lkIEJvb2tpbmcgcmVzb3VyY2UgSUQuXHJcbiAqIEBwYXJhbSB7c3RyaW5nfSBzZWxlY3RlZF90aW1lIFRpbWUgcmFuZ2UsIGUuZy4gXCIwOTowMCAtIDExOjAwXCIuXHJcbiAqIEByZXR1cm5zIHtib29sZWFufVxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fYXBwbHlfYWRkX2Jvb2tpbmdfbW9kYWxfc2VsZWN0ZWRfdGltZSggcmVzb3VyY2VfaWQsIHNlbGVjdGVkX3RpbWUgKXtcclxuXHJcblx0dmFyICRmb3JtID0galF1ZXJ5KCAnI2Jvb2tpbmdfZm9ybScgKyByZXNvdXJjZV9pZCApO1xyXG5cdHZhciB0aW1lX3BhcnRzO1xyXG5cdHZhciBzdGFydF90aW1lO1xyXG5cdHZhciBlbmRfdGltZTtcclxuXHR2YXIgZGlkX3NlbGVjdCA9IGZhbHNlO1xyXG5cdHZhciBoYXNfdGltZV9maWVsZHM7XHJcblxyXG5cdGlmICggISAkZm9ybS5sZW5ndGggfHwgISBzZWxlY3RlZF90aW1lICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0dGltZV9wYXJ0cyA9IHdwYmNfYm9vX2xpc3RpbmdfX3BhcnNlX3NlbGVjdGVkX3RpbWVfcmFuZ2UoIHNlbGVjdGVkX3RpbWUgKTtcclxuXHRzdGFydF90aW1lID0gdGltZV9wYXJ0cy5zdGFydF90aW1lO1xyXG5cdGVuZF90aW1lID0gdGltZV9wYXJ0cy5lbmRfdGltZTtcclxuXHRoYXNfdGltZV9maWVsZHMgPSB3cGJjX2Jvb19saXN0aW5nX19oYXNfYWRkX2Jvb2tpbmdfbW9kYWxfdGltZV9maWVsZHMoICRmb3JtLCByZXNvdXJjZV9pZCApO1xyXG5cclxuXHRpZiAoICEgaGFzX3RpbWVfZmllbGRzICkge1xyXG5cdFx0cmV0dXJuIHdwYmNfYm9vX2xpc3RpbmdfX2Vuc3VyZV9hZGRfYm9va2luZ19tb2RhbF9zZWxlY3RlZF90aW1lX2ZpZWxkcyggJGZvcm0sIHJlc291cmNlX2lkLCBzdGFydF90aW1lLCBlbmRfdGltZSApO1xyXG5cdH1cclxuXHJcblx0JGZvcm0uZmluZCggJ3NlbGVjdFtuYW1lPVwicmFuZ2V0aW1lJyArIHJlc291cmNlX2lkICsgJ1wiXSwgc2VsZWN0W25hbWU9XCJyYW5nZXRpbWUnICsgcmVzb3VyY2VfaWQgKyAnW11cIl0nICkuZWFjaCggZnVuY3Rpb24oKXtcclxuXHRcdGRpZF9zZWxlY3QgPSB3cGJjX2Jvb19saXN0aW5nX19zZWxlY3RfdGltZV9vcHRpb24oIGpRdWVyeSggdGhpcyApLCBbIHNlbGVjdGVkX3RpbWUgXSApIHx8IGRpZF9zZWxlY3Q7XHJcblx0fSApO1xyXG5cclxuXHRpZiAoIHN0YXJ0X3RpbWUgKSB7XHJcblx0XHQkZm9ybS5maW5kKCAnc2VsZWN0W25hbWU9XCJzdGFydHRpbWUnICsgcmVzb3VyY2VfaWQgKyAnXCJdLCBzZWxlY3RbbmFtZT1cInN0YXJ0dGltZScgKyByZXNvdXJjZV9pZCArICdbXVwiXScgKS5lYWNoKCBmdW5jdGlvbigpe1xyXG5cdFx0XHRkaWRfc2VsZWN0ID0gd3BiY19ib29fbGlzdGluZ19fc2VsZWN0X3RpbWVfb3B0aW9uKCBqUXVlcnkoIHRoaXMgKSwgWyBzdGFydF90aW1lIF0gKSB8fCBkaWRfc2VsZWN0O1xyXG5cdFx0fSApO1xyXG5cdFx0aWYgKCAkZm9ybS5maW5kKCAnaW5wdXRbbmFtZT1cInN0YXJ0dGltZScgKyByZXNvdXJjZV9pZCArICdcIl0nICkubm90KCAnW3R5cGU9XCJoaWRkZW5cIl0nICkudmFsKCBzdGFydF90aW1lICkudHJpZ2dlciggJ2lucHV0JyApLnRyaWdnZXIoICdjaGFuZ2UnICkubGVuZ3RoICkge1xyXG5cdFx0XHRkaWRfc2VsZWN0ID0gdHJ1ZTtcclxuXHRcdH1cclxuXHR9XHJcblxyXG5cdGlmICggZW5kX3RpbWUgKSB7XHJcblx0XHQkZm9ybS5maW5kKCAnc2VsZWN0W25hbWU9XCJlbmR0aW1lJyArIHJlc291cmNlX2lkICsgJ1wiXSwgc2VsZWN0W25hbWU9XCJlbmR0aW1lJyArIHJlc291cmNlX2lkICsgJ1tdXCJdJyApLmVhY2goIGZ1bmN0aW9uKCl7XHJcblx0XHRcdGRpZF9zZWxlY3QgPSB3cGJjX2Jvb19saXN0aW5nX19zZWxlY3RfdGltZV9vcHRpb24oIGpRdWVyeSggdGhpcyApLCBbIGVuZF90aW1lIF0gKSB8fCBkaWRfc2VsZWN0O1xyXG5cdFx0fSApO1xyXG5cdFx0aWYgKCAkZm9ybS5maW5kKCAnaW5wdXRbbmFtZT1cImVuZHRpbWUnICsgcmVzb3VyY2VfaWQgKyAnXCJdJyApLm5vdCggJ1t0eXBlPVwiaGlkZGVuXCJdJyApLnZhbCggZW5kX3RpbWUgKS50cmlnZ2VyKCAnaW5wdXQnICkudHJpZ2dlciggJ2NoYW5nZScgKS5sZW5ndGggKSB7XHJcblx0XHRcdGRpZF9zZWxlY3QgPSB0cnVlO1xyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0cmV0dXJuIGRpZF9zZWxlY3Q7XHJcbn1cclxuXHJcbi8qKlxyXG4gKiBBcHBseSBBZGQgQm9va2luZyBtb2RhbCBkYXRlL3RpbWUgY29udGV4dCBhZnRlciBBSkFYLXJlbmRlcmVkIGZvcm0gbGlmZWN5Y2xlIHNjcmlwdHMgcnVuLlxyXG4gKlxyXG4gKiBAcGFyYW0ge09iamVjdH0gZGF0YSBBSkFYIHJlc3BvbnNlIGRhdGEuXHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19wcmVsb2FkX2FkZF9ib29raW5nX21vZGFsX3NlbGVjdGlvbiggZGF0YSApe1xyXG5cclxuXHRkYXRhID0gZGF0YSB8fCB7fTtcclxuXHJcblx0dmFyIHJlc291cmNlX2lkID0gcGFyc2VJbnQoIGRhdGEucmVzb3VyY2VfaWQsIDEwICk7XHJcblx0dmFyIHNlbGVjdGVkX2RhdGUgPSBkYXRhLnNlbGVjdGVkX2RhdGUgfHwgJyc7XHJcblx0dmFyIHNlbGVjdGVkX2RhdGVzID0gd3BiY19ib29fbGlzdGluZ19fcGFyc2Vfc2VsZWN0ZWRfZGF0ZXMoIGRhdGEuc2VsZWN0ZWRfZGF0ZXMgfHwgc2VsZWN0ZWRfZGF0ZSApO1xyXG5cdHZhciBzZWxlY3RlZF90aW1lID0gZGF0YS5zZWxlY3RlZF90aW1lIHx8ICcnO1xyXG5cdHZhciBzZWxlY3RlZF9kYXRlc193aXRob3V0X2NhbGVuZGFyID0gZGF0YS5zZWxlY3RlZF9kYXRlc193aXRob3V0X2NhbGVuZGFyIHx8ICcnO1xyXG5cdHZhciBpc190aW1lX292ZXJyaWRlID0gISEgcGFyc2VJbnQoIGRhdGEudGltZV9vdmVycmlkZV9lbmFibGVkIHx8IDAsIDEwICk7XHJcblx0dmFyIGlzX2ZvcmNlX3JlY3VycmVudF90aW1lID0gd3BiY19ib29fbGlzdGluZ19fc2hvdWxkX2ZvcmNlX3JlY3VycmVudF90aW1lKCBkYXRhLCBzZWxlY3RlZF9kYXRlcyApO1xyXG5cdHZhciBhcHBseV90aW1lO1xyXG5cclxuXHRpZiAoICEgcmVzb3VyY2VfaWQgKSB7XHJcblx0XHRyZXR1cm47XHJcblx0fVxyXG5cclxuXHR3cGJjX2Jvb19saXN0aW5nX19zZXRfbW9kYWxfcmVjdXJyZW50X3RpbWVfb3ZlcnJpZGUoIHJlc291cmNlX2lkLCBpc19mb3JjZV9yZWN1cnJlbnRfdGltZSApO1xyXG5cclxuXHRpZiAoICEgaXNfdGltZV9vdmVycmlkZSApIHtcclxuXHRcdGpRdWVyeSggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fc2VjdGlvbicgKS5maW5kKCAnW2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLXBhbmVsXScgKS5yZW1vdmUoKTtcclxuXHR9XHJcblxyXG5cdGlmIChcclxuXHRcdCAgIHNlbGVjdGVkX2RhdGVzLmxlbmd0aFxyXG5cdFx0JiYgISBzZWxlY3RlZF9kYXRlc193aXRob3V0X2NhbGVuZGFyXHJcblx0KSB7XHJcblx0XHR3cGJjX2Jvb19saXN0aW5nX19hdXRvX3NlbGVjdF9kYXRlc19pbl9jYWxlbmRhciggcmVzb3VyY2VfaWQsIHNlbGVjdGVkX2RhdGVzLCBpc19mb3JjZV9yZWN1cnJlbnRfdGltZSApO1xyXG5cdH1cclxuXHJcblx0aWYgKCAhIHNlbGVjdGVkX3RpbWUgKSB7XHJcblx0XHRyZXR1cm47XHJcblx0fVxyXG5cclxuXHRhcHBseV90aW1lID0gZnVuY3Rpb24oKXtcclxuXHRcdHZhciBpc19jYWxlbmRhcl9kYXRhX2xvYWRlZCA9IChcclxuXHRcdFx0ICAgISBzZWxlY3RlZF9kYXRlXHJcblx0XHRcdHx8ICggJ3VuZGVmaW5lZCcgPT09IHR5cGVvZiBfd3BiYyApXHJcblx0XHRcdHx8ICggJ2Z1bmN0aW9uJyAhPT0gdHlwZW9mIF93cGJjLmJvb2tpbmdzX2luX2NhbGVuZGFyX19nZXRfZm9yX2RhdGUgKVxyXG5cdFx0XHR8fCAoIGZhbHNlICE9PSBfd3BiYy5ib29raW5nc19pbl9jYWxlbmRhcl9fZ2V0X2Zvcl9kYXRlKCByZXNvdXJjZV9pZCwgc2VsZWN0ZWRfZGF0ZSApIClcclxuXHRcdCk7XHJcblxyXG5cdFx0aWYgKCBpc19jYWxlbmRhcl9kYXRhX2xvYWRlZCAmJiAoICdmdW5jdGlvbicgPT09IHR5cGVvZiB3cGJjX2Rpc2FibGVfdGltZV9maWVsZHNfaW5fYm9va2luZ19mb3JtICkgKSB7XHJcblx0XHRcdHdwYmNfZGlzYWJsZV90aW1lX2ZpZWxkc19pbl9ib29raW5nX2Zvcm0oIHJlc291cmNlX2lkICk7XHJcblx0XHR9XHJcblx0XHRpZiAoIGlzX3RpbWVfb3ZlcnJpZGUgKSB7XHJcblx0XHRcdHdwYmNfYm9vX2xpc3RpbmdfX2Vuc3VyZV9hZGRfYm9va2luZ19tb2RhbF90aW1lX292ZXJyaWRlX3BhbmVsKCBqUXVlcnkoICcjYm9va2luZ19mb3JtJyArIHJlc291cmNlX2lkICksIHJlc291cmNlX2lkLCBkYXRhICk7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHRcdHdwYmNfYm9vX2xpc3RpbmdfX2FwcGx5X2FkZF9ib29raW5nX21vZGFsX3NlbGVjdGVkX3RpbWUoIHJlc291cmNlX2lkLCBzZWxlY3RlZF90aW1lICk7XHJcblx0fTtcclxuXHJcblx0alF1ZXJ5KCAnLmJvb2tpbmdfZm9ybV9kaXYnICkub2ZmKCAnd3BiY19ob29rX3RpbWVzbG90c19kaXNhYmxlZC53cGJjX2FkZF9ib29raW5nX21vZGFsX3RpbWUnICkub25lKCAnd3BiY19ob29rX3RpbWVzbG90c19kaXNhYmxlZC53cGJjX2FkZF9ib29raW5nX21vZGFsX3RpbWUnLCBmdW5jdGlvbiggZXZlbnQsIGxvYWRlZF9yZXNvdXJjZV9pZCApe1xyXG5cdFx0aWYgKCBwYXJzZUludCggbG9hZGVkX3Jlc291cmNlX2lkLCAxMCApID09PSByZXNvdXJjZV9pZCApIHtcclxuXHRcdFx0d2luZG93LnNldFRpbWVvdXQoIGFwcGx5X3RpbWUsIDAgKTtcclxuXHRcdH1cclxuXHR9ICk7XHJcblxyXG5cdGpRdWVyeSggJ2JvZHknICkub2ZmKCAnd3BiY19jYWxlbmRhcl9hanhfX2xvYWRlZF9kYXRhLndwYmNfYWRkX2Jvb2tpbmdfbW9kYWxfdGltZScgKS5vbmUoICd3cGJjX2NhbGVuZGFyX2FqeF9fbG9hZGVkX2RhdGEud3BiY19hZGRfYm9va2luZ19tb2RhbF90aW1lJywgZnVuY3Rpb24oIGV2ZW50LCBsb2FkZWRfcmVzb3VyY2VfaWQgKXtcclxuXHRcdGlmICggcGFyc2VJbnQoIGxvYWRlZF9yZXNvdXJjZV9pZCwgMTAgKSA9PT0gcmVzb3VyY2VfaWQgKSB7XHJcblx0XHRcdHdpbmRvdy5zZXRUaW1lb3V0KCBhcHBseV90aW1lLCA4MCApO1xyXG5cdFx0fVxyXG5cdH0gKTtcclxuXHJcblx0d2luZG93LnNldFRpbWVvdXQoIGFwcGx5X3RpbWUsIDM1MCApO1xyXG5cdHdpbmRvdy5zZXRUaW1lb3V0KCBhcHBseV90aW1lLCAxMDAwICk7XHJcbn1cclxuXHJcbi8qKlxyXG4gKiBSZWZyZXNoIG1vZGFsIGZvb3RlciBjb250cm9scyBhZnRlciBBZGQvRWRpdCBCb29raW5nIGNvbnRleHQgY2hhbmdlcy5cclxuICpcclxuICogQHBhcmFtIHtPYmplY3R9ICRtb2RhbCBNb2RhbCBqUXVlcnkgb2JqZWN0LlxyXG4gKiBAcGFyYW0ge09iamVjdH0gZGF0YSBBSkFYIHJlc3BvbnNlIGRhdGEuXHJcbiAqIEBwYXJhbSB7c3RyaW5nfSBtb2RlIEN1cnJlbnQgbW9kYWwgbW9kZS5cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX3N5bmNfYWRkX2Jvb2tpbmdfbW9kYWxfY29udHJvbHMoICRtb2RhbCwgZGF0YSwgbW9kZSApe1xyXG5cclxuXHRkYXRhID0gZGF0YSB8fCB7fTtcclxuXHJcblx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctbW9kZScsIG1vZGUgfHwgZGF0YS5tb2RlIHx8ICdhZGQnICk7XHJcblxyXG5cdHZhciAkcmVzb3VyY2VfY29udHJvbCA9ICRtb2RhbC5maW5kKCAnLndwYmNfbW9kYWxfX2FkZF9ib29raW5nX19yZXNvdXJjZV9jb250cm9sJyApO1xyXG5cdHZhciAkcmVzb3VyY2Vfc2VsZWN0ICA9ICRtb2RhbC5maW5kKCAnI3dwYmNfbW9kYWxfX2FkZF9ib29raW5nX19yZXNvdXJjZV9pZCcgKTtcclxuXHR2YXIgJGZvcm1fc2VsZWN0ICAgICAgPSAkbW9kYWwuZmluZCggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fYm9va2luZ19mb3JtJyApO1xyXG5cdHZhciAkZm9ybV9lZGl0X2xpbmsgICA9ICRtb2RhbC5maW5kKCAnLndwYmNfbW9kYWxfX2FkZF9ib29raW5nX19lZGl0X2Zvcm1fbGluaycgKTtcclxuXHR2YXIgJGFsbG93X3Bhc3RfY29udHJvbCA9ICRtb2RhbC5maW5kKCAnLndwYmNfbW9kYWxfX2FkZF9ib29raW5nX19hbGxvd19wYXN0X2NvbnRyb2wnICk7XG5cdHZhciAkYWxsb3dfcGFzdF90b2dnbGUgID0gJG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLWFkZC1ib29raW5nLWFsbG93LXBhc3RdJyApLmZpcnN0KCk7XG5cdHZhciAkYXBwb2ludG1lbnRfZW50cnkgID0gJG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLWFkZC1hcHBvaW50bWVudC1lbnRyeV0nICk7XG5cdHZhciBjdXJyZW50X21vZGUgICAgICAgID0gbW9kZSB8fCBkYXRhLm1vZGUgfHwgJ2FkZCc7XG5cclxuXHRpZiAoICdlZGl0JyA9PT0gY3VycmVudF9tb2RlICkge1xyXG5cdFx0JHJlc291cmNlX2NvbnRyb2wuaGlkZSgpO1xyXG5cdFx0JGFsbG93X3Bhc3RfY29udHJvbC5oaWRlKCk7XHJcblx0fSBlbHNlIHtcclxuXHRcdCRyZXNvdXJjZV9jb250cm9sLnNob3coKTtcclxuXHRcdCRhbGxvd19wYXN0X2NvbnRyb2wuc2hvdygpO1xuXHR9XG5cblx0JGFwcG9pbnRtZW50X2VudHJ5LnRvZ2dsZSggJ2FkZCcgPT09IGN1cnJlbnRfbW9kZSApO1xuXHJcblx0aWYgKCBkYXRhLnJlc291cmNlX2lkICYmICRyZXNvdXJjZV9zZWxlY3QubGVuZ3RoICkge1xyXG5cdFx0JHJlc291cmNlX3NlbGVjdC52YWwoIFN0cmluZyggZGF0YS5yZXNvdXJjZV9pZCApICk7XHJcblx0fVxyXG5cclxuXHRpZiAoICRmb3JtX3NlbGVjdC5sZW5ndGggKSB7XHJcblx0XHR2YXIgYm9va2luZ19mb3JtID0gZGF0YS5ib29raW5nX2Zvcm0gfHwgJ3N0YW5kYXJkJztcclxuXHRcdGlmICggYm9va2luZ19mb3JtICYmICEgJGZvcm1fc2VsZWN0LmZpbmQoICdvcHRpb24nICkuZmlsdGVyKCBmdW5jdGlvbigpe1xyXG5cdFx0XHRyZXR1cm4galF1ZXJ5KCB0aGlzICkudmFsKCkgPT09IGJvb2tpbmdfZm9ybTtcclxuXHRcdH0gKS5sZW5ndGggKSB7XHJcblx0XHRcdCRmb3JtX3NlbGVjdC5hcHBlbmQoIGpRdWVyeSggJzxvcHRpb24gLz4nICkudmFsKCBib29raW5nX2Zvcm0gKS50ZXh0KCBib29raW5nX2Zvcm0gKSApO1xyXG5cdFx0fVxyXG5cdFx0JGZvcm1fc2VsZWN0LnZhbCggYm9va2luZ19mb3JtICk7XHJcblx0fVxyXG5cclxuXHRpZiAoICRmb3JtX2VkaXRfbGluay5sZW5ndGggKSB7XHJcblx0XHR3cGJjX2Jvb19saXN0aW5nX19zeW5jX2FkZF9ib29raW5nX21vZGFsX2Zvcm1fZWRpdF9saW5rKCAkbW9kYWwgKTtcclxuXHR9XHJcblxyXG5cdGlmICggJGFsbG93X3Bhc3RfdG9nZ2xlLmxlbmd0aCApIHtcclxuXHRcdCRhbGxvd19wYXN0X3RvZ2dsZS5wcm9wKCAnY2hlY2tlZCcsICEhIHBhcnNlSW50KCBkYXRhLmFsbG93X3Bhc3QgfHwgMCwgMTAgKSApO1xyXG5cdH1cclxufVxyXG5cclxuLyoqXHJcbiAqIFN5bmMgRm9ybXMgQnVpbGRlciBlZGl0IGxpbmsgd2l0aCBzZWxlY3RlZCBjdXN0b20gYm9va2luZyBmb3JtLlxyXG4gKlxyXG4gKiBAcGFyYW0ge09iamVjdH0gJG1vZGFsIE1vZGFsIGpRdWVyeSBvYmplY3QuXHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19zeW5jX2FkZF9ib29raW5nX21vZGFsX2Zvcm1fZWRpdF9saW5rKCAkbW9kYWwgKXtcclxuXHJcblx0dmFyICRmb3JtX3NlbGVjdCAgICA9ICRtb2RhbC5maW5kKCAnI3dwYmNfbW9kYWxfX2FkZF9ib29raW5nX19ib29raW5nX2Zvcm0nICk7XHJcblx0dmFyICRmb3JtX2VkaXRfbGluayA9ICRtb2RhbC5maW5kKCAnLndwYmNfbW9kYWxfX2FkZF9ib29raW5nX19lZGl0X2Zvcm1fbGluaycgKTtcclxuXHJcblx0aWYgKCAhICRmb3JtX3NlbGVjdC5sZW5ndGggfHwgISAkZm9ybV9lZGl0X2xpbmsubGVuZ3RoICkge1xyXG5cdFx0cmV0dXJuO1xyXG5cdH1cclxuXHJcblx0dmFyIGZvcm1fbmFtZSA9ICRmb3JtX3NlbGVjdC52YWwoKSB8fCAnc3RhbmRhcmQnO1xyXG5cdHZhciBiYXNlX3VybCAgPSAkZm9ybV9lZGl0X2xpbmsuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1mb3JtLWJ1aWxkZXItdXJsJyApIHx8ICRmb3JtX2VkaXRfbGluay5hdHRyKCAnaHJlZicgKSB8fCAnJztcclxuXHJcblx0aWYgKCAhIGJhc2VfdXJsICkge1xyXG5cdFx0cmV0dXJuO1xyXG5cdH1cclxuXHJcblx0dmFyIHNlcGFyYXRvciA9ICggLTEgPT09IGJhc2VfdXJsLmluZGV4T2YoICc/JyApICkgPyAnPycgOiAnJic7XHJcblx0JGZvcm1fZWRpdF9saW5rLmF0dHIoICdocmVmJywgYmFzZV91cmwgKyBzZXBhcmF0b3IgKyAnZm9ybV9uYW1lPScgKyBlbmNvZGVVUklDb21wb25lbnQoIGZvcm1fbmFtZSApICk7XHJcbn1cclxuXHJcbi8qKlxyXG4gKiBJbml0IG1vZGFsIGZvb3RlciBjb250cm9scy5cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX2luaXRfYWRkX2Jvb2tpbmdfbW9kYWxfY29udHJvbHMoKXtcclxuXHJcblx0alF1ZXJ5KCBkb2N1bWVudCApLm9mZiggJ2NoYW5nZS53cGJjX2FkZF9ib29raW5nX21vZGFsJywgJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fcmVzb3VyY2VfaWQsICN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fYm9va2luZ19mb3JtLCAjd3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX2FsbG93X3Bhc3QnICkub24oXHJcblx0XHQnY2hhbmdlLndwYmNfYWRkX2Jvb2tpbmdfbW9kYWwnLFxyXG5cdFx0JyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fcmVzb3VyY2VfaWQsICN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fYm9va2luZ19mb3JtLCAjd3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX2FsbG93X3Bhc3QnLFxyXG5cdFx0ZnVuY3Rpb24oKXtcclxuXHRcdFx0dmFyICRtb2RhbCA9IGpRdWVyeSggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fc2VjdGlvbicgKTtcclxuXHRcdFx0dmFyIG1vZGUgICA9ICRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLW1vZGUnICkgfHwgJ2FkZCc7XHJcblx0XHRcdHZhciBjaGFuZ2VkX2lkICAgPSBqUXVlcnkoIHRoaXMgKS5hdHRyKCAnaWQnICkgfHwgJyc7XHJcblx0XHRcdHZhciBib29raW5nX2Zvcm0gPSAkbW9kYWwuZmluZCggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fYm9va2luZ19mb3JtJyApLnZhbCgpIHx8ICcnO1xyXG5cclxuXHRcdFx0aWYgKCAnd3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX3Jlc291cmNlX2lkJyA9PT0gY2hhbmdlZF9pZCApIHtcclxuXHRcdFx0XHRib29raW5nX2Zvcm0gPSAnJztcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0d3BiY19ib29fbGlzdGluZ19fY2xpY2tfX2FkZF9ib29raW5nX21vZGFsKCB7XHJcblx0XHRcdFx0bW9kZSAgICAgICAgIDogbW9kZSxcclxuXHRcdFx0XHRib29raW5nX2lkICAgOiAkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1pZCcgKSB8fCAnJyxcclxuXHRcdFx0XHRyZXNvdXJjZV9pZCAgOiAkbW9kYWwuZmluZCggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fcmVzb3VyY2VfaWQnICkudmFsKCkgfHwgJycsXHJcblx0XHRcdFx0Ym9va2luZ19oYXNoIDogJG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctaGFzaCcgKSB8fCAnJyxcclxuXHRcdFx0XHRib29raW5nX2Zvcm0gOiBib29raW5nX2Zvcm0sXHJcblx0XHRcdFx0YWxsb3dfcGFzdCAgIDogJG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLWFkZC1ib29raW5nLWFsbG93LXBhc3RdJyApLmZpcnN0KCkuaXMoICc6Y2hlY2tlZCcgKSA/IDEgOiAwLFxyXG5cdFx0XHRcdHNlbGVjdGVkX2RhdGVzX3dpdGhvdXRfY2FsZW5kYXIgOiAkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1zZWxlY3RlZC1kYXRlcy13aXRob3V0LWNhbGVuZGFyJyApIHx8ICcnLFxyXG5cdFx0XHRcdHNlbGVjdGVkX2RhdGVzIDogJG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctc2VsZWN0ZWQtZGF0ZXMnICkgfHwgJycsXHJcblx0XHRcdFx0c2VsZWN0ZWRfZGF0ZSA6ICRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXNlbGVjdGVkLWRhdGUnICkgfHwgJycsXHJcblx0XHRcdFx0c2VsZWN0ZWRfdGltZSA6ICRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXNlbGVjdGVkLXRpbWUnICkgfHwgJycsXHJcblx0XHRcdFx0dGltZV9vdmVycmlkZV9lbmFibGVkIDogJG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtZW5hYmxlZF0nICkuZmlyc3QoKS5sZW5ndGhcclxuXHRcdFx0XHRcdD8gKCAkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1lbmFibGVkXScgKS5maXJzdCgpLmlzKCAnOmNoZWNrZWQnICkgPyAxIDogMCApXHJcblx0XHRcdFx0XHQ6ICggJG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1lbmFibGVkJyApIHx8IDAgKSxcclxuXHRcdFx0XHR0aW1lX292ZXJyaWRlX3NvdXJjZSA6ICRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtc291cmNlJyApIHx8ICcnLFxyXG5cdFx0XHRcdHRpbWVfb3ZlcnJpZGVfc3RhcnQgOiAkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLXN0YXJ0JyApIHx8ICcnLFxyXG5cdFx0XHRcdHRpbWVfb3ZlcnJpZGVfZW5kIDogJG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1lbmQnICkgfHwgJydcclxuXHRcdFx0fSApO1xyXG5cdFx0fVxyXG5cdCk7XHJcblxyXG5cdGpRdWVyeSggZG9jdW1lbnQgKS5vZmYoICdjaGFuZ2Uud3BiY19hZGRfYm9va2luZ19tb2RhbF90aW1lX292ZXJyaWRlJywgJ1tkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1lbmFibGVkXScgKS5vbihcclxuXHRcdCdjaGFuZ2Uud3BiY19hZGRfYm9va2luZ19tb2RhbF90aW1lX292ZXJyaWRlJyxcclxuXHRcdCdbZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtZW5hYmxlZF0nLFxyXG5cdFx0ZnVuY3Rpb24oKXtcclxuXHRcdFx0dmFyICRtb2RhbCA9IGpRdWVyeSggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fc2VjdGlvbicgKTtcclxuXHRcdFx0dmFyIHJlc291cmNlX2lkID0gcGFyc2VJbnQoICRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXJlc291cmNlLWlkJyApIHx8IDAsIDEwICk7XHJcblx0XHRcdHZhciAkZm9ybSA9IGpRdWVyeSggJyNib29raW5nX2Zvcm0nICsgcmVzb3VyY2VfaWQgKTtcclxuXHJcblx0XHRcdGlmICggcmVzb3VyY2VfaWQgJiYgJGZvcm0ubGVuZ3RoICkge1xyXG5cdFx0XHRcdHdwYmNfYm9vX2xpc3RpbmdfX2FwcGx5X2FkZF9ib29raW5nX21vZGFsX3RpbWVfb3ZlcnJpZGVfc3RhdGUoICRmb3JtLCByZXNvdXJjZV9pZCApO1xyXG5cdFx0XHRcdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtZW5hYmxlZCcsIGpRdWVyeSggdGhpcyApLmlzKCAnOmNoZWNrZWQnICkgPyAnMScgOiAnMCcgKTtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cdCk7XHJcbn1cclxualF1ZXJ5KCBkb2N1bWVudCApLnJlYWR5KCBmdW5jdGlvbigpe1xyXG5cdHdwYmNfYm9vX2xpc3RpbmdfX2luaXRfYWRkX2Jvb2tpbmdfbW9kYWxfY29udHJvbHMoKTtcclxufSApO1xyXG5cclxuLyoqXHJcbiAqIFByZXBhcmUgc2VsZWN0ZWQgdGltZWxpbmUgaW50ZXJ2YWwgYmVmb3JlIEFkZCBCb29raW5nIG1vZGFsIHN1Ym1pdC5cclxuICpcclxuICogQHBhcmFtIHtudW1iZXJ9IHJlc291cmNlX2lkIEJvb2tpbmcgcmVzb3VyY2UgSUQuXHJcbiAqIEByZXR1cm5zIHtib29sZWFufVxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fcHJlcGFyZV9hZGRfYm9va2luZ19tb2RhbF90aW1lX292ZXJyaWRlKCByZXNvdXJjZV9pZCApe1xyXG5cclxuXHR2YXIgJG1vZGFsID0galF1ZXJ5KCAnI3dwYmNfbW9kYWxfX2FkZF9ib29raW5nX19zZWN0aW9uJyApO1xyXG5cdHZhciAkZm9ybSA9IGpRdWVyeSggJyNib29raW5nX2Zvcm0nICsgcmVzb3VyY2VfaWQgKTtcclxuXHR2YXIgJHdyYXAgPSAkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1wYW5lbF0nICkuZmlyc3QoKTtcclxuXHR2YXIgJGVuYWJsZWQgPSAkd3JhcC5maW5kKCAnW2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLWVuYWJsZWRdJyApLmZpcnN0KCk7XHJcblx0dmFyICRzdGFydDtcclxuXHR2YXIgJGVuZDtcclxuXHJcblx0aWYgKCAhICRtb2RhbC5pcyggJzp2aXNpYmxlJyApIHx8ICEgJHdyYXAubGVuZ3RoIHx8ICEgJGVuYWJsZWQuaXMoICc6Y2hlY2tlZCcgKSApIHtcclxuXHRcdHJldHVybiB0cnVlO1xyXG5cdH1cclxuXHJcblx0d3BiY19ib29fbGlzdGluZ19fYXBwbHlfYWRkX2Jvb2tpbmdfbW9kYWxfdGltZV9vdmVycmlkZV9zdGF0ZSggJGZvcm0sIHJlc291cmNlX2lkICk7XHJcblxyXG5cdCRzdGFydCA9ICR3cmFwLmZpbmQoICdbZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtZmllbGQ9XCJzdGFydFwiXScgKS5maXJzdCgpO1xyXG5cdCRlbmQgPSAkd3JhcC5maW5kKCAnW2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLWZpZWxkPVwiZW5kXCJdJyApLmZpcnN0KCk7XHJcblxyXG5cdGlmICggISAkc3RhcnQudmFsKCkgfHwgISAkZW5kLnZhbCgpICkge1xyXG5cdFx0aWYgKCAnZnVuY3Rpb24nID09PSB0eXBlb2Ygd3BiY19mcm9udF9lbmRfX3Nob3dfbWVzc2FnZV9fd2FybmluZyApIHtcclxuXHRcdFx0d3BiY19mcm9udF9lbmRfX3Nob3dfbWVzc2FnZV9fd2FybmluZyggJHdyYXAuZ2V0KCAwICksICdTZWxlY3RlZCB0aW1lbGluZSBpbnRlcnZhbCBpcyBub3QgY29tcGxldGUuJyApO1xyXG5cdFx0fVxyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0JG1vZGFsXHJcblx0XHQuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLWVuYWJsZWQnLCAnMScgKVxyXG5cdFx0LmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1zdGFydCcsICRzdGFydC52YWwoKSApXHJcblx0XHQuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLWVuZCcsICRlbmQudmFsKCkgKTtcclxuXHJcblx0cmV0dXJuIHRydWU7XHJcbn1cclxuXHJcbi8qKlxyXG4gKiBPcGVuIEFkZC9FZGl0IEJvb2tpbmcgbW9kYWwuXHJcbiAqXHJcbiAqIEBwYXJhbSB7T2JqZWN0fSBhcmdzIE1vZGFsIGNvbnRleHQuXHJcbiAqIEByZXR1cm5zIHtib29sZWFufHVuZGVmaW5lZH1cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19hZGRfYm9va2luZ19tb2RhbCggYXJncyApe1xyXG5cclxuXHRpZiAoICEgd3BiY19pc19tb2RhbF9hY2Nlc3NpYmxlKCAnI3dwYmNfbW9kYWxfX2FkZF9ib29raW5nX19zZWN0aW9uJyApICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0YXJncyA9IGFyZ3MgfHwge307XHJcblxyXG5cdHZhciAkbW9kYWwgPSBqUXVlcnkoICcjd3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX3NlY3Rpb24nICk7XHJcblx0dmFyICRib2R5ID0galF1ZXJ5KCAnI3dwYmNfbW9kYWxfX2FkZF9ib29raW5nX19ib2R5JyApO1xyXG5cdHZhciBub25jZSA9ICRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLW5vbmNlJyApO1xyXG5cdHZhciBtb2RlID0gYXJncy5tb2RlIHx8ICggYXJncy5ib29raW5nX2hhc2ggPyAnZWRpdCcgOiAnYWRkJyApO1xyXG5cdHZhciB0aXRsZSA9ICggJ2VkaXQnID09PSBtb2RlICkgPyAnRWRpdCBib29raW5nJyA6ICdBZGQgYm9va2luZyc7XHJcblx0dmFyIGFsbG93X3Bhc3QgPSBhcmdzLmFsbG93X3Bhc3QgPyAxIDogMDtcclxuXHJcblx0aWYgKCAhIGFsbG93X3Bhc3QgJiYgJG1vZGFsLmZpbmQoICdbZGF0YS13cGJjLWFkZC1ib29raW5nLWFsbG93LXBhc3RdJyApLmZpcnN0KCkuaXMoICc6Y2hlY2tlZCcgKSApIHtcclxuXHRcdGFsbG93X3Bhc3QgPSAxO1xyXG5cdH1cclxuXHJcblx0aWYgKCAnZWRpdCcgPT09IG1vZGUgKSB7XHJcblx0XHRhbGxvd19wYXN0ID0gMTtcclxuXHR9XHJcblxyXG5cdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXJlc291cmNlLWlkJywgJycgKTtcclxuXHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1oYXNoJywgYXJncy5ib29raW5nX2hhc2ggfHwgJycgKTtcclxuXHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1pZCcsIGFyZ3MuYm9va2luZ19pZCB8fCAnJyApO1xyXG5cdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLW1vZGUnLCBtb2RlICk7XHJcblx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctYWxsb3ctcGFzdCcsIGFsbG93X3Bhc3QgPyAnMScgOiAnMCcgKTtcclxuXHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1zZWxlY3RlZC1kYXRlcy13aXRob3V0LWNhbGVuZGFyJywgYXJncy5zZWxlY3RlZF9kYXRlc193aXRob3V0X2NhbGVuZGFyIHx8ICcnICk7XHJcblx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctc2VsZWN0ZWQtZGF0ZXMnLCBhcmdzLnNlbGVjdGVkX2RhdGVzIHx8IGFyZ3Muc2VsZWN0ZWRfZGF0ZSB8fCAnJyApO1xyXG5cdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXNlbGVjdGVkLWRhdGUnLCBhcmdzLnNlbGVjdGVkX2RhdGUgfHwgJycgKTtcclxuXHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1zZWxlY3RlZC10aW1lJywgYXJncy5zZWxlY3RlZF90aW1lIHx8ICcnICk7XHJcblx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1lbmFibGVkJywgYXJncy50aW1lX292ZXJyaWRlX2VuYWJsZWQgPyAnMScgOiAnMCcgKTtcclxuXHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLXNvdXJjZScsIGFyZ3MudGltZV9vdmVycmlkZV9zb3VyY2UgfHwgJycgKTtcclxuXHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLXN0YXJ0JywgYXJncy50aW1lX292ZXJyaWRlX3N0YXJ0IHx8ICcnICk7XHJcblx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1lbmQnLCBhcmdzLnRpbWVfb3ZlcnJpZGVfZW5kIHx8ICcnICk7XHJcblx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctZm9yY2UtcmVjdXJyZW50LXRpbWUnLCB3cGJjX2Jvb19saXN0aW5nX19zaG91bGRfZm9yY2VfcmVjdXJyZW50X3RpbWUoIGFyZ3MsIHdwYmNfYm9vX2xpc3RpbmdfX3BhcnNlX3NlbGVjdGVkX2RhdGVzKCBhcmdzLnNlbGVjdGVkX2RhdGVzIHx8IGFyZ3Muc2VsZWN0ZWRfZGF0ZSApICkgPyAnMScgOiAnMCcgKTtcclxuXHRpZiAoICEgYXJncy50aW1lX292ZXJyaWRlX2VuYWJsZWQgKSB7XHJcblx0XHQkbW9kYWwuZmluZCggJ1tkYXRhLXdwYmMtYWRkLWJvb2tpbmctdGltZS1vdmVycmlkZS1wYW5lbF0nICkucmVtb3ZlKCk7XHJcblx0fVxyXG5cdGFyZ3MuYWxsb3dfcGFzdCA9IGFsbG93X3Bhc3Q7XHJcblx0d3BiY19ib29fbGlzdGluZ19fc3luY19hZGRfYm9va2luZ19tb2RhbF9jb250cm9scyggJG1vZGFsLCBhcmdzLCBtb2RlICk7XHJcblx0JG1vZGFsLmZpbmQoICcud3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX3RpdGxlJyApLnRleHQoIHRpdGxlICk7XHJcblx0JG1vZGFsLmZpbmQoICcud3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX2Jvb2tpbmdfaWQnICkuaHRtbCggYXJncy5ib29raW5nX2lkID8gKCAnSUQ6ICcgKyBhcmdzLmJvb2tpbmdfaWQgKSA6ICcnICk7XHJcblx0JG1vZGFsLmZpbmQoICcjd3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX2J1dHRvbl9zZW5kJyApLnRleHQoICggJ2VkaXQnID09PSBtb2RlICkgPyAnU2F2ZSBib29raW5nJyA6ICdBZGQgYm9va2luZycgKTtcclxuXHQkYm9keS5odG1sKCB3cGJjX2Jvb19saXN0aW5nX19nZXRfYWRkX2Jvb2tpbmdfbW9kYWxfbG9hZGluZ19odG1sKCkgKTtcclxuXHJcblx0JG1vZGFsLndwYmNfbXlfbW9kYWwoICdzaG93JyApO1xyXG5cclxuXHRqUXVlcnkucG9zdChcclxuXHRcdHdwYmNfdXJsX2FqYXgsXHJcblx0XHR7XHJcblx0XHRcdGFjdGlvbiAgICAgICA6ICdXUEJDX0FKWF9BRERfQk9PS0lOR19NT0RBTCcsXHJcblx0XHRcdG5vbmNlICAgICAgICA6IG5vbmNlLFxyXG5cdFx0XHRtb2RlICAgICAgICAgOiBtb2RlLFxyXG5cdFx0XHRib29raW5nX2lkICAgOiBhcmdzLmJvb2tpbmdfaWQgfHwgJycsXHJcblx0XHRcdHJlc291cmNlX2lkICA6IGFyZ3MucmVzb3VyY2VfaWQgfHwgJycsXHJcblx0XHRcdGJvb2tpbmdfaGFzaCA6IGFyZ3MuYm9va2luZ19oYXNoIHx8ICcnLFxyXG5cdFx0XHRib29raW5nX2Zvcm0gOiBhcmdzLmJvb2tpbmdfZm9ybSB8fCAnJyxcclxuXHRcdFx0YWxsb3dfcGFzdCAgIDogYWxsb3dfcGFzdCxcclxuXHRcdFx0c2VsZWN0ZWRfZGF0ZXNfd2l0aG91dF9jYWxlbmRhciA6IGFyZ3Muc2VsZWN0ZWRfZGF0ZXNfd2l0aG91dF9jYWxlbmRhciB8fCAnJyxcclxuXHRcdFx0c2VsZWN0ZWRfZGF0ZXMgOiBhcmdzLnNlbGVjdGVkX2RhdGVzIHx8IGFyZ3Muc2VsZWN0ZWRfZGF0ZSB8fCAnJyxcclxuXHRcdFx0c2VsZWN0ZWRfZGF0ZSA6IGFyZ3Muc2VsZWN0ZWRfZGF0ZSB8fCAnJyxcclxuXHRcdFx0c2VsZWN0ZWRfdGltZSA6IGFyZ3Muc2VsZWN0ZWRfdGltZSB8fCAnJyxcclxuXHRcdFx0dGltZV9vdmVycmlkZV9lbmFibGVkIDogYXJncy50aW1lX292ZXJyaWRlX2VuYWJsZWQgPyAxIDogMCxcclxuXHRcdFx0dGltZV9vdmVycmlkZV9zb3VyY2UgOiBhcmdzLnRpbWVfb3ZlcnJpZGVfc291cmNlIHx8ICcnLFxyXG5cdFx0XHR0aW1lX292ZXJyaWRlX3N0YXJ0IDogYXJncy50aW1lX292ZXJyaWRlX3N0YXJ0IHx8ICcnLFxyXG5cdFx0XHR0aW1lX292ZXJyaWRlX2VuZCA6IGFyZ3MudGltZV9vdmVycmlkZV9lbmQgfHwgJydcclxuXHRcdH0sXHJcblx0XHRmdW5jdGlvbiggcmVzcG9uc2UgKXtcclxuXHJcblx0XHRcdGlmICggISByZXNwb25zZSB8fCAhIHJlc3BvbnNlLnN1Y2Nlc3MgKSB7XHJcblx0XHRcdFx0dmFyIG1lc3NhZ2UgPSAoIHJlc3BvbnNlICYmIHJlc3BvbnNlLmRhdGEgJiYgcmVzcG9uc2UuZGF0YS5tZXNzYWdlICkgPyByZXNwb25zZS5kYXRhLm1lc3NhZ2UgOiAnVW5hYmxlIHRvIGxvYWQgYm9va2luZyBmb3JtLic7XHJcblx0XHRcdFx0JGJvZHkuaHRtbCggJzxkaXYgY2xhc3M9XCJ3cGJjLXNldHRpbmdzLW5vdGljZSBub3RpY2Utd2FybmluZ1wiIHN0eWxlPVwidGV4dC1hbGlnbjpsZWZ0XCI+JyArIG1lc3NhZ2UgKyAnPC9kaXY+JyApO1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctcmVzb3VyY2UtaWQnLCByZXNwb25zZS5kYXRhLnJlc291cmNlX2lkIHx8ICcnICk7XHJcblx0XHRcdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLWhhc2gnLCByZXNwb25zZS5kYXRhLmJvb2tpbmdfaGFzaCB8fCAnJyApO1xyXG5cdFx0XHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1pZCcsIHJlc3BvbnNlLmRhdGEuYm9va2luZ19pZCB8fCAnJyApO1xyXG5cdFx0XHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1tb2RlJywgcmVzcG9uc2UuZGF0YS5tb2RlIHx8IG1vZGUgKTtcclxuXHRcdFx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctYWxsb3ctcGFzdCcsIHJlc3BvbnNlLmRhdGEuYWxsb3dfcGFzdCA/ICcxJyA6ICcwJyApO1xyXG5cdFx0XHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1zZWxlY3RlZC1kYXRlcy13aXRob3V0LWNhbGVuZGFyJywgcmVzcG9uc2UuZGF0YS5zZWxlY3RlZF9kYXRlc193aXRob3V0X2NhbGVuZGFyIHx8ICcnICk7XHJcblx0XHRcdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXNlbGVjdGVkLWRhdGVzJywgcmVzcG9uc2UuZGF0YS5zZWxlY3RlZF9kYXRlcyB8fCByZXNwb25zZS5kYXRhLnNlbGVjdGVkX2RhdGUgfHwgJycgKTtcclxuXHRcdFx0JG1vZGFsLmF0dHIoICdkYXRhLXdwYmMtYWRkLWJvb2tpbmctc2VsZWN0ZWQtZGF0ZScsIHJlc3BvbnNlLmRhdGEuc2VsZWN0ZWRfZGF0ZSB8fCAnJyApO1xyXG5cdFx0XHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy1zZWxlY3RlZC10aW1lJywgcmVzcG9uc2UuZGF0YS5zZWxlY3RlZF90aW1lIHx8ICcnICk7XHJcblx0XHRcdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtZW5hYmxlZCcsIHJlc3BvbnNlLmRhdGEudGltZV9vdmVycmlkZV9lbmFibGVkID8gJzEnIDogJzAnICk7XHJcblx0XHRcdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtc291cmNlJywgcmVzcG9uc2UuZGF0YS50aW1lX292ZXJyaWRlX3NvdXJjZSB8fCAnJyApO1xyXG5cdFx0XHQkbW9kYWwuYXR0ciggJ2RhdGEtd3BiYy1hZGQtYm9va2luZy10aW1lLW92ZXJyaWRlLXN0YXJ0JywgcmVzcG9uc2UuZGF0YS50aW1lX292ZXJyaWRlX3N0YXJ0IHx8ICcnICk7XHJcblx0XHRcdCRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXRpbWUtb3ZlcnJpZGUtZW5kJywgcmVzcG9uc2UuZGF0YS50aW1lX292ZXJyaWRlX2VuZCB8fCAnJyApO1xyXG5cdFx0XHR3cGJjX2Jvb19saXN0aW5nX19zeW5jX2FkZF9ib29raW5nX21vZGFsX2NvbnRyb2xzKCAkbW9kYWwsIHJlc3BvbnNlLmRhdGEsIHJlc3BvbnNlLmRhdGEubW9kZSB8fCBtb2RlICk7XHJcblx0XHRcdCRtb2RhbC5maW5kKCAnLndwYmNfbW9kYWxfX2FkZF9ib29raW5nX190aXRsZScgKS50ZXh0KCByZXNwb25zZS5kYXRhLnRpdGxlIHx8IHRpdGxlICk7XHJcblx0XHRcdCRtb2RhbC5maW5kKCAnLndwYmNfbW9kYWxfX2FkZF9ib29raW5nX19ib29raW5nX2lkJyApLmh0bWwoIHJlc3BvbnNlLmRhdGEuYm9va2luZ19pZCA/ICggJ0lEOiAnICsgcmVzcG9uc2UuZGF0YS5ib29raW5nX2lkICkgOiAnJyApO1xyXG5cdFx0XHQkbW9kYWwuZmluZCggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fYnV0dG9uX3NlbmQnICkudGV4dCggcmVzcG9uc2UuZGF0YS5idXR0b25fdGl0bGUgfHwgKCAoICdlZGl0JyA9PT0gbW9kZSApID8gJ1NhdmUgYm9va2luZycgOiAnQWRkIGJvb2tpbmcnICkgKTtcclxuXHRcdFx0d3BiY19ib29fbGlzdGluZ19fc2V0X2FkZF9ib29raW5nX21vZGFsX2JvZHlfaHRtbCggJGJvZHksIHJlc3BvbnNlLmRhdGEuaHRtbCB8fCAnJyApO1xyXG5cclxuXHRcdFx0aWYgKCAnZnVuY3Rpb24nID09PSB0eXBlb2Ygd3BiY19ob29rX19pbml0X2Jvb2tpbmdfZm9ybV93aXphcmRfYnV0dG9ucyApIHtcclxuXHRcdFx0XHR3cGJjX2hvb2tfX2luaXRfYm9va2luZ19mb3JtX3dpemFyZF9idXR0b25zKCk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGlmICggJ3VuZGVmaW5lZCcgIT09IHR5cGVvZiBfd3BiYyApIHtcclxuXHRcdFx0XHRfd3BiYy5zZXRfb3RoZXJfcGFyYW0oICd0aGlzX3BhZ2VfYm9va2luZ19oYXNoJywgcmVzcG9uc2UuZGF0YS5ib29raW5nX2hhc2ggfHwgJycgKTtcclxuXHRcdFx0XHRfd3BiYy5zZXRfb3RoZXJfcGFyYW0oICd0aGlzX3BhZ2VfYWxsb3dfcGFzdCcsIHJlc3BvbnNlLmRhdGEuYWxsb3dfcGFzdCA/IDEgOiAwICk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGlmICggJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mIHdwYmNfYnNfamF2YXNjcmlwdF90b29sdGlwcyApIHtcclxuXHRcdFx0XHR3cGJjX2JzX2phdmFzY3JpcHRfdG9vbHRpcHMoKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRpZiAoICdmdW5jdGlvbicgPT09IHR5cGVvZiB3cGJjX2JzX2phdmFzY3JpcHRfcG9wb3ZlciApIHtcclxuXHRcdFx0XHR3cGJjX2JzX2phdmFzY3JpcHRfcG9wb3ZlcigpO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHR3cGJjX2Jvb19saXN0aW5nX19wcmVsb2FkX2FkZF9ib29raW5nX21vZGFsX3NlbGVjdGlvbiggcmVzcG9uc2UuZGF0YSApO1xyXG5cdFx0fVxyXG5cdCkuZmFpbCggZnVuY3Rpb24oKXtcclxuXHRcdCRib2R5Lmh0bWwoICc8ZGl2IGNsYXNzPVwid3BiYy1zZXR0aW5ncy1ub3RpY2Ugbm90aWNlLXdhcm5pbmdcIiBzdHlsZT1cInRleHQtYWxpZ246bGVmdFwiPlVuYWJsZSB0byBsb2FkIGJvb2tpbmcgZm9ybS48L2Rpdj4nICk7XHJcblx0fSApO1xyXG59XHJcblxyXG4vKipcclxuICogUmVsb2FkIEJvb2tpbmcgTGlzdGluZyBhZnRlciBBZGQvRWRpdCBCb29raW5nIG1vZGFsIHNhdmVkIHN1Y2Nlc3NmdWxseS5cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX3JlbG9hZF9hZnRlcl9hZGRfYm9va2luZ19tb2RhbF9zdWJtaXQoKXtcclxuXHJcblx0dmFyICRtb2RhbCA9IGpRdWVyeSggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fc2VjdGlvbicgKTtcclxuXHJcblx0aWYgKCAkbW9kYWwubGVuZ3RoICYmICggJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mICRtb2RhbC53cGJjX215X21vZGFsICkgKSB7XHJcblx0XHQkbW9kYWwud3BiY19teV9tb2RhbCggJ2hpZGUnICk7XHJcblx0fVxyXG5cclxuXHRpZiAoXHJcblx0XHQgICAoICdmdW5jdGlvbicgPT09IHR5cGVvZiB3aW5kb3cud3BiY19hanhfYm9va2luZ19zZW5kX3NlYXJjaF9yZXF1ZXN0X3dpdGhfcGFyYW1zIClcclxuXHRcdCYmICggJ3VuZGVmaW5lZCcgIT09IHR5cGVvZiB3aW5kb3cud3BiY19hanhfYm9va2luZ19saXN0aW5nIClcclxuXHQpIHtcclxuXHRcdHdpbmRvdy53cGJjX2FqeF9ib29raW5nX3NlbmRfc2VhcmNoX3JlcXVlc3Rfd2l0aF9wYXJhbXMoIHt9ICk7XHJcblx0XHRyZXR1cm47XHJcblx0fVxyXG5cclxuXHRpZiAoICdmdW5jdGlvbicgPT09IHR5cGVvZiB3aW5kb3cud3BiY19hanhfYm9va2luZ19fYWN0dWFsX2xpc3RpbmdfX3Nob3cgKSB7XHJcblx0XHR3aW5kb3cud3BiY19hanhfYm9va2luZ19fYWN0dWFsX2xpc3RpbmdfX3Nob3coKTtcclxuXHR9XHJcbn1cclxuXHJcbi8qKlxyXG4gKiBTdWJtaXQgQWRkL0VkaXQgQm9va2luZyBtb2RhbCBmb3JtLlxyXG4gKlxyXG4gKiBAcmV0dXJucyB7Ym9vbGVhbnx1bmRlZmluZWR9XHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19zdWJtaXRfX2FkZF9ib29raW5nX21vZGFsKCl7XHJcblxyXG5cdHZhciAkbW9kYWwgPSBqUXVlcnkoICcjd3BiY19tb2RhbF9fYWRkX2Jvb2tpbmdfX3NlY3Rpb24nICk7XHJcblx0dmFyICRmb3JtID0gJG1vZGFsLmZpbmQoICdmb3JtLmJvb2tpbmdfZm9ybScgKS5maXJzdCgpO1xyXG5cdHZhciByZXNvdXJjZV9pZCA9IDA7XHJcblxyXG5cdGlmICggJGZvcm0ubGVuZ3RoICkge1xyXG5cdFx0cmVzb3VyY2VfaWQgPSBwYXJzZUludCggKCAkZm9ybS5hdHRyKCAnaWQnICkgfHwgJycgKS5yZXBsYWNlKCAnYm9va2luZ19mb3JtJywgJycgKSwgMTAgKTtcclxuXHR9XHJcblxyXG5cdGlmICggISByZXNvdXJjZV9pZCApIHtcclxuXHRcdHJlc291cmNlX2lkID0gcGFyc2VJbnQoICRtb2RhbC5hdHRyKCAnZGF0YS13cGJjLWFkZC1ib29raW5nLXJlc291cmNlLWlkJyApLCAxMCApO1xyXG5cdH1cclxuXHJcblx0aWYgKCAhIHJlc291cmNlX2lkICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0dmFyIHN1Ym1pdF9mb3JtID0gJGZvcm0ubGVuZ3RoID8gJGZvcm0uZ2V0KCAwICkgOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCggJ2Jvb2tpbmdfZm9ybScgKyByZXNvdXJjZV9pZCApO1xyXG5cdHZhciBsb2NhbGUgPSAoICd1bmRlZmluZWQnICE9PSB0eXBlb2YgX3dwYmMgKSA/IF93cGJjLmdldF9vdGhlcl9wYXJhbSggJ2xvY2FsZV9hY3RpdmUnICkgOiAnJztcclxuXHR2YXIgc3VibWl0X3Jlc3VsdDtcclxuXHJcblx0aWYgKCAhIHdwYmNfYm9vX2xpc3RpbmdfX3ByZXBhcmVfYWRkX2Jvb2tpbmdfbW9kYWxfdGltZV9vdmVycmlkZSggcmVzb3VyY2VfaWQgKSApIHtcclxuXHRcdHJldHVybiBmYWxzZTtcclxuXHR9XHJcblxyXG5cdGpRdWVyeSggJ2JvZHknICkub2ZmKCAnd3BiY19ib29raW5nX2Zvcm1fc3VibWl0X3N1Y2Nlc3Mud3BiY19hZGRfYm9va2luZ19tb2RhbF9yZWxvYWQnIClcclxuXHRcdC5vbiggJ3dwYmNfYm9va2luZ19mb3JtX3N1Ym1pdF9zdWNjZXNzLndwYmNfYWRkX2Jvb2tpbmdfbW9kYWxfcmVsb2FkJywgZnVuY3Rpb24oIGV2ZW50LCBzdWJtaXR0ZWRfcmVzb3VyY2VfaWQgKXtcclxuXHJcblx0XHRcdGlmICggcGFyc2VJbnQoIHN1Ym1pdHRlZF9yZXNvdXJjZV9pZCwgMTAgKSAhPT0gcmVzb3VyY2VfaWQgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRqUXVlcnkoICdib2R5JyApLm9mZiggJ3dwYmNfYm9va2luZ19mb3JtX3N1Ym1pdF9zdWNjZXNzLndwYmNfYWRkX2Jvb2tpbmdfbW9kYWxfcmVsb2FkJyApO1xyXG5cclxuXHRcdFx0aWYgKCAhIGpRdWVyeSggJyN3cGJjX21vZGFsX19hZGRfYm9va2luZ19fc2VjdGlvbicgKS5pcyggJzp2aXNpYmxlJyApICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0d3BiY19ib29fbGlzdGluZ19fcmVsb2FkX2FmdGVyX2FkZF9ib29raW5nX21vZGFsX3N1Ym1pdCgpO1xyXG5cdFx0fSApO1xyXG5cclxuXHRzdWJtaXRfcmVzdWx0ID0gd3BiY19ib29raW5nX2Zvcm1fc3VibWl0KCBzdWJtaXRfZm9ybSwgcmVzb3VyY2VfaWQsIGxvY2FsZSApO1xyXG5cclxuXHRpZiAoIGZhbHNlID09PSBzdWJtaXRfcmVzdWx0ICkge1xyXG5cdFx0alF1ZXJ5KCAnYm9keScgKS5vZmYoICd3cGJjX2Jvb2tpbmdfZm9ybV9zdWJtaXRfc3VjY2Vzcy53cGJjX2FkZF9ib29raW5nX21vZGFsX3JlbG9hZCcgKTtcclxuXHR9XHJcblxyXG5cdHJldHVybiBzdWJtaXRfcmVzdWx0O1xyXG59XHJcblxyXG4vKipcclxuICogQ2hhbmdlIHBheW1lbnQgQ29zdC5cclxuICpcclxuICogQHBhcmFtIGJvb2tpbmdfaWRcdFx0XHQtIElEIG9mIGJvb2tpbmcuXHJcbiAqIEBwYXJhbSBjb3N0XHQgICAgICAgICAgICAgICAgLSBwYXltZW50IGNvc3QuXHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19jbGlja19fc2V0X2Jvb2tpbmdfY29zdCggYm9va2luZ19pZCwgY29zdCApIHtcclxuXHJcblx0aWYgKCAhIHdwYmNfaXNfbW9kYWxfYWNjZXNzaWJsZSggJyN3cGJjX21vZGFsX19ib29raW5nX2Nvc3RfZWRpdF9fc2VjdGlvbicgKSApIHtcclxuXHRcdHJldHVybiBmYWxzZTtcclxuXHR9XHJcblxyXG5cdC8vIFNldCBib29raW5nIGNvc3QuXHJcblx0alF1ZXJ5KCAnI3dwYmNfbW9kYWxfX2Jvb2tpbmdfY29zdF9lZGl0X192YWx1ZScgKS52YWwoIGNvc3QgKTtcclxuXHJcblx0Ly8gU2V0IGJvb2tpbmcgSUQuXHJcblx0alF1ZXJ5KCAnI3dwYmNfbW9kYWxfX2Jvb2tpbmdfY29zdF9lZGl0X19ib29raW5nX2lkJyApLnZhbCggYm9va2luZ19pZCApO1xyXG5cclxuXHQvLyBJRCB0aXRsZS5cclxuXHRqUXVlcnkoICcud3BiY19tb2RhbF9fYm9va2luZ19jb3N0X2VkaXRfX2Jvb2tpbmdfaWQnICkuaHRtbCggJ0lEOiAnICsgYm9va2luZ19pZCApO1xyXG5cclxuXHQvLyBTaG93IE1vZGFsLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19ib29raW5nX2Nvc3RfZWRpdF9fc2VjdGlvbicgKS53cGJjX215X21vZGFsKCAnc2hvdycgKTtcclxuXHJcblx0Ly8gU2V0IGZvY3VzIHRvIGlucHV0LlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19ib29raW5nX2Nvc3RfZWRpdF9fdmFsdWUnICkudHJpZ2dlciggJ2ZvY3VzJyApO1xyXG59XHJcblxyXG4vKipcclxuICogQ2hhbmdlIHBheW1lbnQgU3RhdHVzLlxyXG4gKlxyXG4gKiBAcGFyYW0gYm9va2luZ19pZFx0XHRcdC0gSUQgb2YgYm9va2luZy5cclxuICogQHBhcmFtIHNlbGVjdGVkX3BheV9zdGF0dXNcdC0gcGF5bWVudCBzdGF0dXMuXHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19jbGlja19fc2V0X3BheW1lbnRfc3RhdHVzKCBib29raW5nX2lkLCBzZWxlY3RlZF9wYXlfc3RhdHVzICkge1xyXG5cclxuXHRpZiAoICEgd3BiY19pc19tb2RhbF9hY2Nlc3NpYmxlKCAnI3dwYmNfbW9kYWxfX3BheW1lbnRfc3RhdHVzX2VkaXRfX3NlY3Rpb24nICkgKSB7XHJcblx0XHRyZXR1cm4gZmFsc2U7XHJcblx0fVxyXG5cclxuXHR2YXIgalNlbGVjdCA9IGpRdWVyeSggJyN3cGJjX21vZGFsX19wYXltZW50X3N0YXR1c19lZGl0X192YWx1ZScgKTtcclxuXHJcblx0Ly8gU2VsZWN0IFN0YXR1cy5cclxuXHRpZiAoICggISBpc05hTiggcGFyc2VGbG9hdCggc2VsZWN0ZWRfcGF5X3N0YXR1cyApICkpIHx8ICgnJyA9PT0gc2VsZWN0ZWRfcGF5X3N0YXR1cykgKSB7XHRcdC8vIElzIGl0IGZsb2F0IC0gdGhlbiAgaXQncyB1bmtub3duLlxyXG5cdFx0alNlbGVjdC5maW5kKCAnb3B0aW9uW3ZhbHVlPVwiMVwiXScgKS5wcm9wKCAnc2VsZWN0ZWQnLCB0cnVlICk7XHRcdFx0XHRcdFx0XHRcdC8vIFVua25vd24gIHZhbHVlIGlzICcxJyBpbiBzZWxlY3QgYm94LlxyXG5cdH0gZWxzZSB7XHJcblx0XHRqU2VsZWN0LmZpbmQoICdvcHRpb25bdmFsdWU9XCInICsgc2VsZWN0ZWRfcGF5X3N0YXR1cyArICdcIl0nICkucHJvcCggJ3NlbGVjdGVkJywgdHJ1ZSApO1x0XHQvLyBPdGhlcndpc2Uga25vd24gcGF5bWVudCBzdGF0dXMuXHJcblx0fVxyXG5cdC8vIFNldCBib29raW5nIElELlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19wYXltZW50X3N0YXR1c19lZGl0X19ib29raW5nX2lkJyApLnZhbCggYm9va2luZ19pZCApO1xyXG5cclxuXHQvLyBJRCB0aXRsZS5cclxuXHRqUXVlcnkoICcud3BiY19tb2RhbF9fcGF5bWVudF9zdGF0dXNfZWRpdF9fYm9va2luZ19pZCcgKS5odG1sKCAnSUQ6ICcgKyBib29raW5nX2lkICk7XHJcblxyXG5cdC8vIFNob3cgTW9kYWwuXHJcblx0alF1ZXJ5KCAnI3dwYmNfbW9kYWxfX3BheW1lbnRfc3RhdHVzX2VkaXRfX3NlY3Rpb24nICkud3BiY19teV9tb2RhbCggJ3Nob3cnICk7XHJcblxyXG5cdC8vIFNldCBmb2N1cyB0byBpbnB1dC5cclxuXHRqUXVlcnkoICcjd3BiY19tb2RhbF9fcGF5bWVudF9zdGF0dXNfZWRpdF9fdmFsdWUnICkudHJpZ2dlciggJ2ZvY3VzJyApO1xyXG59XHJcblxyXG4vKipcclxuICogU2VuZCBwYXltZW50IHJlcXVlc3RcclxuICpcclxuICogQHBhcmFtIGJvb2tpbmdfaWRcclxuICogQHBhcmFtIHZpc2l0b3Jib29raW5ncGF5dXJsXHJcbiAqIEBwYXJhbSBjb3N0XHJcbiAqIEByZXR1cm5zIHtib29sZWFufVxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fY2xpY2tfX3NlbmRfcGF5bWVudF9yZXF1ZXN0KCBib29raW5nX2lkLCB2aXNpdG9yYm9va2luZ3BheXVybCwgY29zdCApe1xyXG5cclxuXHRpZiAoICEgd3BiY19pc19tb2RhbF9hY2Nlc3NpYmxlKCAnI3dwYmNfbW9kYWxfX3NlbmRfcGF5bWVudF9yZXF1ZXN0X19zZWN0aW9uJyApICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0Ly8gU2V0IGJvb2tpbmcgY29zdC5cclxuXHRqUXVlcnkoICcjd3BiY19tb2RhbF9fc2VuZF9wYXltZW50X3JlcXVlc3RfX3VybCcgKS52YWwoIHZpc2l0b3Jib29raW5ncGF5dXJsICk7XHJcblxyXG5cdC8vIFNldCBib29raW5nIElELlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19zZW5kX3BheW1lbnRfcmVxdWVzdF9fYm9va2luZ19pZCcgKS52YWwoIGJvb2tpbmdfaWQgKTtcclxuXHJcblx0Ly8gSUQgdGl0bGUuXHJcblx0alF1ZXJ5KCAnLndwYmNfbW9kYWxfX3NlbmRfcGF5bWVudF9yZXF1ZXN0X19ib29raW5nX2lkJyApLmh0bWwoICdJRDogJyArIGJvb2tpbmdfaWQgKTtcclxuXHJcblx0Ly8gQ29zdC5cclxuXHRqUXVlcnkoICcud3BiY19tb2RhbF9fc2VuZF9wYXltZW50X3JlcXVlc3RfX2Nvc3QnICkuaHRtbCggY29zdCApO1xyXG5cclxuXHQvLyBTaG93IE1vZGFsLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19zZW5kX3BheW1lbnRfcmVxdWVzdF9fc2VjdGlvbicgKS53cGJjX215X21vZGFsKCAnc2hvdycgKTtcclxuXHJcblx0Ly8gU2V0IGZvY3VzIHRvIGlucHV0LlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19zZW5kX3BheW1lbnRfcmVxdWVzdF9fdmFsdWUnICkudHJpZ2dlciggJ2ZvY3VzJyApO1xyXG5cclxufVxyXG5cclxuLyoqXHJcbiAqIFNhdmUgTm90ZXNcclxuICpcclxuICogQHBhcmFtIGJvb2tpbmdfaWRcclxuICogQHBhcmFtIG5vdGVfdGV4dFxyXG4gKiBAcmV0dXJucyB7Ym9vbGVhbn1cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19zZXRfYm9va2luZ19ub3RlKCBib29raW5nX2lkLCBub3RlX3RleHQgKXtcclxuXHJcblx0aWYgKCAhIHdwYmNfaXNfbW9kYWxfYWNjZXNzaWJsZSggJyN3cGJjX21vZGFsX19zZXRfYm9va2luZ19ub3RlX19zZWN0aW9uJyApICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0Ly8gU2V0IE5vdGUuXHJcblx0alF1ZXJ5KCAnI3dwYmNfbW9kYWxfX3NldF9ib29raW5nX25vdGVfX3ZhbHVlJyApLnZhbCggbm90ZV90ZXh0ICk7XHJcblxyXG5cdC8vIFNldCBib29raW5nIElELlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19zZXRfYm9va2luZ19ub3RlX19ib29raW5nX2lkJyApLnZhbCggYm9va2luZ19pZCApO1xyXG5cclxuXHQvLyBJRCB0aXRsZS5cclxuXHRqUXVlcnkoICcud3BiY19tb2RhbF9fc2V0X2Jvb2tpbmdfbm90ZV9fYm9va2luZ19pZCcgKS5odG1sKCAnSUQ6ICcgKyBib29raW5nX2lkICk7XHJcblxyXG5cdC8vIFNob3cgTW9kYWwuXHJcblx0alF1ZXJ5KCAnI3dwYmNfbW9kYWxfX3NldF9ib29raW5nX25vdGVfX3NlY3Rpb24nICkud3BiY19teV9tb2RhbCggJ3Nob3cnICk7XHJcblxyXG5cdC8vIFNldCBmb2N1cyB0byBpbnB1dC4gLy8galF1ZXJ5KCAnI3dwYmNfbW9kYWxfX3NldF9ib29raW5nX25vdGVfX3ZhbHVlJyApLnRyaWdnZXIoICdmb2N1cycgKTsgLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19zZXRfYm9va2luZ19ub3RlX192YWx1ZScgKS5zY3JvbGxUb3AoIDAgKTtcclxuXHJcbn1cclxuXHJcbi8qKlxyXG4gKiBDaGFuZ2UgUmVzb3VyY2UgZm9yIEJvb2tpbmdcclxuICpcclxuICogQHBhcmFtIGJvb2tpbmdfaWRcdFx0XHQtIElEIG9mIGJvb2tpbmcuXHJcbiAqIEBwYXJhbSByZXNvdXJjZV9pZCAgICAgICAgICAgLSBJRCBvZiBib29raW5nIHJlc291cmNlLlxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fY2xpY2tfX2NoYW5nZV9ib29raW5nX3Jlc291cmNlKCBib29raW5nX2lkLCByZXNvdXJjZV9pZCApe1xyXG5cclxuXHRpZiAoICEgd3BiY19pc19tb2RhbF9hY2Nlc3NpYmxlKCAnI3dwYmNfbW9kYWxfX2NoYW5nZV9ib29raW5nX3Jlc291cmNlX19zZWN0aW9uJyApICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0Ly8gU2VsZWN0IGJvb2tpbmcgcmVzb3VyY2UgIHRoYXQgYmVsb25nIHRvICBib29raW5nLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19jaGFuZ2VfYm9va2luZ19yZXNvdXJjZV9fcmVzb3VyY2VfaWQnICkudmFsKCByZXNvdXJjZV9pZCApLnRyaWdnZXIoICdjaGFuZ2UnICk7XHJcblxyXG5cdC8vIFNldCBib29raW5nIElELlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19jaGFuZ2VfYm9va2luZ19yZXNvdXJjZV9fYm9va2luZ19pZCcgKS52YWwoIGJvb2tpbmdfaWQgKTtcclxuXHQvLyBJRCB0aXRsZS5cclxuXHRqUXVlcnkoICcud3BiY19tb2RhbF9fY2hhbmdlX2Jvb2tpbmdfcmVzb3VyY2VfX2Jvb2tpbmdfaWQnICkuaHRtbCggJ0lEOiAnICsgYm9va2luZ19pZCApO1xyXG5cclxuXHQvLyBTaG93IE1vZGFsLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19jaGFuZ2VfYm9va2luZ19yZXNvdXJjZV9fc2VjdGlvbicgKS53cGJjX215X21vZGFsKCAnc2hvdycgKTtcclxuXHJcblx0Ly8gU2V0IGZvY3VzIHRvIGlucHV0LlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19jaGFuZ2VfYm9va2luZ19yZXNvdXJjZV9fcmVzb3VyY2VfaWQnICkudHJpZ2dlciggJ2ZvY3VzJyApO1xyXG59XHJcblxyXG4vKipcclxuICogU2V0IHVuYXZhaWxhYmxlIHRpbWVzIGZvciBib29raW5nIHJlc291cmNlIGFuZCBkYXRlcy5cclxuICpcclxuICogQHBhcmFtIGJvb2tpbmdfaWQgICAgSUQgb2YgYm9va2luZy5cclxuICogQHBhcmFtIHJlc291cmNlX2lkICAgSUQgb2YgYm9va2luZyByZXNvdXJjZS5cclxuICogQHBhcmFtIGRhdGVfc3RhcnQgICAgQm9va2luZyBzdGFydCBkYXRlLlxyXG4gKiBAcGFyYW0gZGF0ZV9lbmQgICAgICBCb29raW5nIGVuZCBkYXRlLlxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fY2xpY2tfX3NldF91bmF2YWlsYWJsZV90aW1lcyggYm9va2luZ19pZCwgcmVzb3VyY2VfaWQsIGRhdGVfc3RhcnQsIGRhdGVfZW5kICl7XHJcblxyXG5cdGlmICggISB3cGJjX2lzX21vZGFsX2FjY2Vzc2libGUoICcjd3BiY19tb2RhbF9fc2V0X3VuYXZhaWxhYmxlX3RpbWVzX19zZWN0aW9uJyApICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0dmFyICRtb2RhbCA9IGpRdWVyeSggJyN3cGJjX21vZGFsX19zZXRfdW5hdmFpbGFibGVfdGltZXNfX3NlY3Rpb24nICk7XHJcblx0dmFyICRwYWdlID0gJG1vZGFsLmZpbmQoICcud3BiY190c19wYWdlJyApLmZpcnN0KCk7XHJcblxyXG5cdGlmICggYm9va2luZ19pZCApIHtcclxuXHRcdGpRdWVyeSggJy53cGJjX21vZGFsX19zZXRfdW5hdmFpbGFibGVfdGltZXNfX2Jvb2tpbmdfaWQnICkuaHRtbCggJ0lEOiAnICsgYm9va2luZ19pZCApO1xyXG5cdH0gZWxzZSB7XHJcblx0XHRqUXVlcnkoICcud3BiY19tb2RhbF9fc2V0X3VuYXZhaWxhYmxlX3RpbWVzX19ib29raW5nX2lkJyApLmh0bWwoICcnICk7XHJcblx0fVxyXG5cclxuXHQkbW9kYWwud3BiY19teV9tb2RhbCggJ3Nob3cnICk7XHJcblxyXG5cdGlmICggJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mIHdpbmRvdy53cGJjX2F2YWlsYWJpbGl0eV90aW1lc2xvdHNfaW5pdCApIHtcclxuXHRcdHdpbmRvdy53cGJjX2F2YWlsYWJpbGl0eV90aW1lc2xvdHNfaW5pdCggJHBhZ2UgKTtcclxuXHR9XHJcblxyXG5cdGlmICggJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mIHdpbmRvdy53cGJjX2F2YWlsYWJpbGl0eV90aW1lc2xvdHNfc2V0X2NvbnRleHQgKSB7XHJcblx0XHR3aW5kb3cud3BiY19hdmFpbGFiaWxpdHlfdGltZXNsb3RzX3NldF9jb250ZXh0KFxyXG5cdFx0XHQkcGFnZSxcclxuXHRcdFx0e1xyXG5cdFx0XHRcdHJlc291cmNlX2lkOiByZXNvdXJjZV9pZCxcclxuXHRcdFx0XHRkYXRlX3N0YXJ0OiBkYXRlX3N0YXJ0LFxyXG5cdFx0XHRcdGRhdGVfZW5kOiBkYXRlX2VuZFxyXG5cdFx0XHR9XHJcblx0XHQpO1xyXG5cdH1cclxufVxyXG5cclxuLyoqXHJcbiAqIER1cGxpY2F0ZSBCb29raW5nIGludG8gYW5vdGhlciByZXNvdXJjZS5cclxuICpcclxuICogQHBhcmFtIGJvb2tpbmdfaWRcdFx0XHQtIElEIG9mIGJvb2tpbmcuXHJcbiAqIEBwYXJhbSByZXNvdXJjZV9pZCAgICAgICAgICAgLSBJRCBvZiBib29raW5nIHJlc291cmNlLlxyXG4gKi9cclxuZnVuY3Rpb24gd3BiY19ib29fbGlzdGluZ19fY2xpY2tfX2R1cGxpY2F0ZV9ib29raW5nX3RvX290aGVyX3Jlc291cmNlKCBib29raW5nX2lkLCByZXNvdXJjZV9pZCApe1xyXG5cclxuXHRpZiAoICEgd3BiY19pc19tb2RhbF9hY2Nlc3NpYmxlKCAnI3dwYmNfbW9kYWxfX2R1cGxpY2F0ZV9ib29raW5nX3RvX290aGVyX3Jlc291cmNlX19zZWN0aW9uJyApICkge1xyXG5cdFx0cmV0dXJuIGZhbHNlO1xyXG5cdH1cclxuXHJcblx0Ly8gU2VsZWN0IGJvb2tpbmcgcmVzb3VyY2UgIHRoYXQgYmVsb25nIHRvICBib29raW5nLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19kdXBsaWNhdGVfYm9va2luZ190b19vdGhlcl9yZXNvdXJjZV9fcmVzb3VyY2VfaWQnICkudmFsKCByZXNvdXJjZV9pZCApLnRyaWdnZXIoICdjaGFuZ2UnICk7XHJcblxyXG5cdC8vIFNldCBib29raW5nIElELlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19kdXBsaWNhdGVfYm9va2luZ190b19vdGhlcl9yZXNvdXJjZV9fYm9va2luZ19pZCcgKS52YWwoIGJvb2tpbmdfaWQgKTtcclxuXHQvLyBJRCB0aXRsZS5cclxuXHRqUXVlcnkoICcud3BiY19tb2RhbF9fZHVwbGljYXRlX2Jvb2tpbmdfdG9fb3RoZXJfcmVzb3VyY2VfX2Jvb2tpbmdfaWQnICkuaHRtbCggJ0lEOiAnICsgYm9va2luZ19pZCApO1xyXG5cclxuXHQvLyBTaG93IE1vZGFsLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19kdXBsaWNhdGVfYm9va2luZ190b19vdGhlcl9yZXNvdXJjZV9fc2VjdGlvbicgKS53cGJjX215X21vZGFsKCAnc2hvdycgKTtcclxuXHJcblx0Ly8gU2V0IGZvY3VzIHRvIGlucHV0LlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19kdXBsaWNhdGVfYm9va2luZ190b19vdGhlcl9yZXNvdXJjZV9fcmVzb3VyY2VfaWQnICkudHJpZ2dlciggJ2ZvY3VzJyApO1xyXG59XHJcblxyXG4vKipcclxuICogQ2hhbmdlIExvY2FsZSBvZiBCb29raW5nLlxyXG4gKlxyXG4gKiBAcGFyYW0gYm9va2luZ19pZFx0XHRcdC0gSUQgb2YgYm9va2luZy5cclxuICogQHBhcmFtIHJlc291cmNlX2lkICAgICAgICAgICAtIElEIG9mIGJvb2tpbmcgcmVzb3VyY2UuXHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19jbGlja19fc2V0X2Jvb2tpbmdfbG9jYWxlKCBib29raW5nX2lkLCBzZWxlY3RlZF9sb2NhbGVfdmFsdWUgKXtcclxuXHJcblx0aWYgKCAhIHdwYmNfaXNfbW9kYWxfYWNjZXNzaWJsZSggJyN3cGJjX21vZGFsX19zZXRfYm9va2luZ19sb2NhbGVfX3NlY3Rpb24nICkgKSB7XHJcblx0XHRyZXR1cm4gZmFsc2U7XHJcblx0fVxyXG5cclxuXHQvLyBTZWxlY3QgYm9va2luZyBMb2NhbGUgIHRoYXQgYmVsb25nIHRvICBib29raW5nLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19zZXRfYm9va2luZ19sb2NhbGUnICkudmFsKCBzZWxlY3RlZF9sb2NhbGVfdmFsdWUgKS50cmlnZ2VyKCAnY2hhbmdlJyApO1xyXG5cclxuXHQvLyB2YXIgalNlbGVjdCA9IGpRdWVyeSggJyNzZXRfYm9va2luZ19sb2NhbGVfX3Jlc291cmNlX3NlbGVjdCcgKTtcclxuXHQvLyBqU2VsZWN0LmZpbmQoICdvcHRpb25bdmFsdWU9XCInICsgcmVzb3VyY2VfaWQgKyAnXCJdJyApLnByb3AoICdzZWxlY3RlZCcsIHRydWUgKTtcdFx0Ly8gT3RoZXJ3aXNlIGtub3duIHBheW1lbnQgc3RhdHVzLlxyXG5cclxuXHQvLyBTZXQgYm9va2luZyBJRC5cclxuXHRqUXVlcnkoICcjd3BiY19tb2RhbF9fc2V0X2Jvb2tpbmdfbG9jYWxlX19ib29raW5nX2lkJyApLnZhbCggYm9va2luZ19pZCApO1xyXG5cdC8vIElEIHRpdGxlLlxyXG5cdGpRdWVyeSggJy53cGJjX21vZGFsX19zZXRfYm9va2luZ19sb2NhbGVfX2Jvb2tpbmdfaWQnICkuaHRtbCggJ0lEOiAnICsgYm9va2luZ19pZCApO1xyXG5cclxuXHQvLyBTaG93IE1vZGFsLlxyXG5cdGpRdWVyeSggJyN3cGJjX21vZGFsX19zZXRfYm9va2luZ19sb2NhbGVfX3NlY3Rpb24nICkud3BiY19teV9tb2RhbCggJ3Nob3cnICk7XHJcblxyXG5cdC8vIFNldCBmb2N1cyB0byBpbnB1dC5cclxuXHRqUXVlcnkoICcjd3BiY19tb2RhbF9fc2V0X2Jvb2tpbmdfbG9jYWxlJyApLnRyaWdnZXIoICdmb2N1cycgKTtcclxufVxyXG5cclxuXHJcbi8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG4vLyA9PSBGaWx0ZXIgVG9vbGJhciA9PVxyXG4vLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cclxuLyoqXHJcbiAqID09IFwiU29ydCBCeVwiIEJ1dHRvbiA9PVxyXG4gKiBUaGlzIGZ1bmN0aW9uIHVwZGF0ZSBUaXRsZSBpbiBEcm9wZG93biBtZW51LlxyXG4gKiBJdCBleGVjdXRlZCwgYWZ0ZXIgcmVjZXZpbmcgQWpheCByZXNwb25zZS5cclxuICogQW5kIGJhc2VkIG9uIHBhcmFtZXRlcnMgb2YgdGhpcyByZXNwb25zZSwgd2UgZ2V0IG9wdGlvbiB0aXRsZSBmcm9tIGRyb3Bkb3duIGxpc3Qgb3B0aW9ucyBhbmQgc2hvdyBpdCBpbiB0b2dnbGUgdGl0bGUuXHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19pbml0X2hvb2tfX3NvcnRfYnkoKSB7XHJcblxyXG5cdHZhciBlbF9pZCA9ICd3aF9zb3J0JztcclxuXHJcblx0dmFyIHBhcmFtZXRlcl92YWx1ZSA9IHdwYmNfYWp4X2Jvb2tpbmdfbGlzdGluZy5zZWFyY2hfZ2V0X3BhcmFtKCBlbF9pZCApO1xyXG5cclxuXHR2YXIgal9vcHRpb25fbGluayA9IGpRdWVyeSggJy51bF9kcm9wZG93bl9tZW51X2xpX18nICsgZWxfaWQgKyAnX18nICsgcGFyYW1ldGVyX3ZhbHVlICk7XHJcblx0aWYgKCBqX29wdGlvbl9saW5rLmxlbmd0aCApIHtcclxuXHRcdGpRdWVyeSggJy51bF9kcm9wZG93bl9tZW51X18nICsgZWxfaWQgKyAnIC51bF9kcm9wZG93bl9tZW51X3RvZ2dsZSAuc2VsZWN0ZWRfdmFsdWUnICkuaHRtbCggal9vcHRpb25fbGluay5odG1sKCkgKTtcclxuXHR9IGVsc2Uge1xyXG5cdFx0alF1ZXJ5KCAnLnVsX2Ryb3Bkb3duX21lbnVfXycgKyBlbF9pZCArICcgLnVsX2Ryb3Bkb3duX21lbnVfdG9nZ2xlIC5zZWxlY3RlZF92YWx1ZScgKS5odG1sKCAnLS0tJyApO1xyXG5cdH1cclxufVxyXG5cclxuLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXHJcbi8vID09IExpc3RpbmcgSGVhZGVyIFRhYmxlID09XHJcbi8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxyXG4vKipcclxuICogPT0gXCJFeHBhbmQgQWxsIFJvd3NcIiBCdXR0b24gPT1cclxuICovXHJcbmZ1bmN0aW9uIHdwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19leHBhbmRfYWxsX3Jvd3MoKSB7XHJcblx0alF1ZXJ5KCAnLndwYmNfcm93X3dyYXAnICkucmVtb3ZlQ2xhc3MoICdtYXhfaGVpZ2h0X2EnICk7XHJcblx0alF1ZXJ5KCAnLndwYmNfcm93X3dyYXAgLndwYmNfaWNuX2V4cGFuZF9sZXNzJyApLnNob3coKTtcclxuXHRqUXVlcnkoICcud3BiY19yb3dfd3JhcCAud3BiY19pY25fZXhwYW5kX21vcmUnICkuaGlkZSgpO1xyXG5cdGpRdWVyeSggJy53cGJjX2J0bl9leHBhbmRfY29sYXBzZV9hbGwnICkudG9nZ2xlKCk7XHJcbn1cclxuXHJcblxyXG4vKipcclxuICogPT0gXCJDb2xwYXNlIEFsbCBSb3dzXCIgQnV0dG9uID09XHJcbiAqL1xyXG5mdW5jdGlvbiB3cGJjX2Jvb19saXN0aW5nX19jbGlja19fY29sYXBzZV9hbGxfcm93cygpIHtcclxuXHRqUXVlcnkoICcud3BiY19yb3dfd3JhcCcgKS5hZGRDbGFzcyggJ21heF9oZWlnaHRfYScgKTtcclxuXHRqUXVlcnkoICcud3BiY19yb3dfd3JhcCAud3BiY19pY25fZXhwYW5kX2xlc3MnICkuaGlkZSgpO1xyXG5cdGpRdWVyeSggJy53cGJjX3Jvd193cmFwIC53cGJjX2ljbl9leHBhbmRfbW9yZScgKS5zaG93KCk7XHJcblx0alF1ZXJ5KCAnLndwYmNfYnRuX2V4cGFuZF9jb2xhcHNlX2FsbCcgKS50b2dnbGUoKTtcclxufVxyXG4iXSwibWFwcGluZ3MiOiI7O0FBQUE7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTs7QUFFQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLFNBQVNBLHdCQUF3QkEsQ0FBRUMsT0FBTyxFQUFHO0VBQzVDLElBQUssVUFBVSxLQUFLLE9BQVFDLE1BQU0sQ0FBRUQsT0FBUSxDQUFDLENBQUNFLGFBQWMsRUFBRztJQUM5REMsS0FBSyxDQUFFLGlIQUFrSCxDQUFDO0lBQzFILE9BQU8sS0FBSztFQUNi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
