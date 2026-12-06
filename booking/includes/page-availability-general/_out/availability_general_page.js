"use strict";

/**
 * General Availability UI.
 */
(function ($, w) {
  'use strict';

  var cfg = w.wpbc_availability_general_page || {};
  var preview_timer = 0;
  var preview_frame = 0;
  var preview_ajax = null;
  var observer = null;
  var preview_unavailable_classes = 'wpbc_ag_preview_unavailable wpbc_ag_preview_weekday_unavailable wpbc_ag_preview_from_today_unavailable wpbc_ag_preview_limit_available_from_today wpbc_ag_preview_buffer_unavailable weekday_unavailable from_today_unavailable limit_available_from_today buffer_unavailable';
  function trim_text(value) {
    return String(value || '').trim();
  }
  function switch_panel($tab) {
    var panel_id = $tab.attr('aria-controls');
    var $tabs = $tab.closest('.wpbc_ag_rightbar_tabs').find('[role="tab"]');
    var $panels = $('.wpbc_ag_rightbar_panels [role="tabpanel"]');
    $tabs.attr('aria-selected', 'false');
    $tab.attr('aria-selected', 'true');
    $panels.attr('hidden', 'hidden').attr('aria-hidden', 'true');
    $('#' + panel_id).removeAttr('hidden').attr('aria-hidden', 'false');
  }
  function toggle_group($button) {
    var $group = $button.closest('.wpbc_ui__collapsible_group');
    var $fields = $group.find('> .group__fields');
    var is_open = $group.hasClass('is-open');
    $group.toggleClass('is-open', !is_open);
    $button.attr('aria-expanded', is_open ? 'false' : 'true');
    $fields.prop('hidden', is_open).attr('aria-hidden', is_open ? 'true' : 'false');
  }
  function close_group($group) {
    var $button = $group.find('> .group__header');
    var $fields = $group.find('> .group__fields');
    $group.removeClass('is-open');
    $button.attr('aria-expanded', 'false');
    $fields.prop('hidden', true).attr('aria-hidden', 'true');
  }
  function open_group(group_name, is_exclusive) {
    var $group = $('.wpbc_ui__collapsible_group[data-group="' + group_name + '"]');
    var $button = $group.find('> .group__header');
    var $fields = $group.find('> .group__fields');
    if (!$group.length) {
      return;
    }
    if (is_exclusive) {
      $group.siblings('.wpbc_ui__collapsible_group').each(function () {
        close_group($(this));
      });
    }
    $group.addClass('is-open');
    $button.attr('aria-expanded', 'true');
    $fields.prop('hidden', false).attr('aria-hidden', 'false');
  }
  function scroll_to_group(group_name) {
    var $group = $('.wpbc_ui__collapsible_group[data-group="' + group_name + '"]');
    var $scroll_parent = $();
    var scroll_parent_el;
    var group_el;
    var scroll_top;
    var parent_rect;
    var group_rect;
    if (!$group.length) {
      return;
    }
    $group.parents().each(function () {
      var $candidate = $(this);
      var overflow_y = $candidate.css('overflow-y');
      if ($candidate.hasClass('simplebar-content-wrapper') || /(auto|scroll)/.test(overflow_y) && this.scrollHeight > this.clientHeight) {
        $scroll_parent = $candidate;
        return false;
      }
    });
    if (!$scroll_parent.length) {
      $scroll_parent = $group.closest('.wpbc_ui_el__vert_right_bar__content').find('.simplebar-content-wrapper').first();
    }
    if (!$scroll_parent.length) {
      $group.get(0).scrollIntoView({
        block: 'nearest'
      });
      return;
    }
    scroll_parent_el = $scroll_parent.get(0);
    group_el = $group.get(0);
    parent_rect = scroll_parent_el.getBoundingClientRect();
    group_rect = group_el.getBoundingClientRect();
    scroll_top = $scroll_parent.scrollTop() + group_rect.top - parent_rect.top - 10;
    $scroll_parent.stop().animate({
      scrollTop: Math.max(0, scroll_top)
    }, 180);
  }
  function apply_open_section_from_url() {
    var section_groups = {
      weekdays: 'general-availability-weekdays',
      from_today: 'general-availability-from-today',
      buffer: 'general-availability-buffer',
      working_time: 'general-availability-working-time'
    };
    var group_name = section_groups[cfg.open_section] || '';
    if ('' === group_name) {
      return;
    }
    open_group(group_name, true);
    $.each([120, 650], function (index, delay) {
      setTimeout(function () {
        scroll_to_group(group_name);
      }, delay);
    });
  }
  function refresh_buffer_fields() {
    var value = $('input[name="booking_unavailable_extra_in_out"]:checked').val() || '';
    $('.wpbc_ag_buffer_fields').each(function () {
      var $panel = $(this);
      $panel.toggleClass('is-visible', $panel.data('buffer-panel') === value);
    });
  }
  function is_buffer_available() {
    return !(cfg.is_buffer_available === false || cfg.is_buffer_available === 'false' || cfg.is_buffer_available === 0 || cfg.is_buffer_available === '0');
  }
  function is_available_limit_available() {
    return !(cfg.is_available_limit_available === false || cfg.is_available_limit_available === 'false' || cfg.is_available_limit_available === 0 || cfg.is_available_limit_available === '0');
  }
  function sync_range_from_select(select) {
    var $select = $(select);
    var name = $select.attr('name');
    var selected_index = $select.prop('selectedIndex');
    var selected_text = trim_text($select.find('option:selected').text());
    var $range = $('[data-wpbc-ag-range-for="' + name + '"]');
    var $value = $('[data-wpbc-ag-range-value-for="' + name + '"]');
    if (!$range.length) {
      return;
    }
    $range.val(selected_index < 0 ? 0 : selected_index);
    $value.text(selected_text);
  }
  function sync_select_from_range(range) {
    var $range = $(range);
    var name = $range.attr('data-wpbc-ag-range-for');
    var $select = $('[name="' + name + '"]');
    var index = parseInt($range.val(), 10) || 0;
    if (!$select.length) {
      return;
    }
    $select.prop('selectedIndex', index);
    sync_range_from_select($select);
  }
  function sync_all_ranges() {
    $('[data-wpbc-ag-range-for]').each(function () {
      var name = $(this).attr('data-wpbc-ag-range-for');
      sync_range_from_select($('[name="' + name + '"]').first());
    });
  }
  function step_select_value(button) {
    var $button = $(button);
    var name = $button.attr('data-wpbc-ag-stepper');
    var step = parseInt($button.attr('data-step'), 10) || 0;
    var $select = $('[name="' + name + '"]').first();
    var current_index;
    var next_index;
    if (!$select.length || $select.prop('disabled')) {
      return;
    }
    current_index = $select.prop('selectedIndex');
    next_index = Math.max(0, Math.min($select.find('option').length - 1, current_index + step));
    if (next_index === current_index) {
      return;
    }
    $select.prop('selectedIndex', next_index).trigger('change');
  }
  function get_form() {
    return $('[data-wpbc-ag-settings-form="1"]').first();
  }
  function collect_settings() {
    var $form = get_form();
    var weekdays = [];
    $form.find('input[name="booking_unavailable_days[]"]:checked').each(function () {
      weekdays.push(parseInt(this.value, 10));
    });
    return {
      weekdays: weekdays,
      booking_unavailable_days_num_from_today: $form.find('[name="booking_unavailable_days_num_from_today"]').val() || '0',
      booking_available_days_num_from_today: $form.find('[name="booking_available_days_num_from_today"]').val() || '',
      booking_unavailable_extra_in_out: $form.find('[name="booking_unavailable_extra_in_out"]:checked').val() || '',
      booking_unavailable_extra_minutes_in: $form.find('[name="booking_unavailable_extra_minutes_in"]').val() || '',
      booking_unavailable_extra_minutes_out: $form.find('[name="booking_unavailable_extra_minutes_out"]').val() || '',
      booking_unavailable_extra_days_in: $form.find('[name="booking_unavailable_extra_days_in"]').val() || '',
      booking_unavailable_extra_days_out: $form.find('[name="booking_unavailable_extra_days_out"]').val() || '',
      working_time: get_working_time_settings_from_form()
    };
  }
  function set_select_value(name, value) {
    var $field = get_form().find('[name="' + name + '"]').first();
    if (!$field.length) {
      return;
    }
    $field.val(value);
    if (String($field.val()) !== String(value)) {
      $field.prop('selectedIndex', 0);
    }
  }
  function apply_settings_to_form(settings) {
    var $form = get_form();
    var weekdays = settings && settings.weekdays ? settings.weekdays : [];
    if (!$form.length || !settings) {
      return;
    }
    $form.find('input[name="booking_unavailable_days[]"]').prop('checked', false);
    $.each(weekdays, function (index, day_num) {
      $form.find('input[name="booking_unavailable_days[]"][value="' + parseInt(day_num, 10) + '"]').prop('checked', true);
    });
    set_select_value('booking_unavailable_days_num_from_today', settings.booking_unavailable_days_num_from_today || '0');
    set_select_value('booking_available_days_num_from_today', settings.booking_available_days_num_from_today || '');
    set_select_value('booking_unavailable_extra_minutes_in', settings.booking_unavailable_extra_minutes_in || '');
    set_select_value('booking_unavailable_extra_minutes_out', settings.booking_unavailable_extra_minutes_out || '');
    set_select_value('booking_unavailable_extra_days_in', settings.booking_unavailable_extra_days_in || '');
    set_select_value('booking_unavailable_extra_days_out', settings.booking_unavailable_extra_days_out || '');
    $form.find('input[name="booking_unavailable_extra_in_out"]').prop('checked', false);
    $form.find('input[name="booking_unavailable_extra_in_out"][value="' + (settings.booking_unavailable_extra_in_out || '') + '"]').prop('checked', true);
    apply_working_time_settings_to_form(settings.working_time || {}, $('#wpbc_ag_resource_id').val());
    refresh_buffer_fields();
    sync_all_ranges();
    schedule_preview_refresh();
  }
  function date_from_sql(sql_date) {
    var parts = String(sql_date || '').split('-');
    if (parts.length !== 3) {
      return null;
    }
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 0, 0, 0);
  }
  function get_today_date() {
    var arr = w._wpbc && typeof w._wpbc.get_other_param === 'function' ? w._wpbc.get_other_param('today_arr') : null;
    if (arr && arr.length >= 3) {
      return new Date(parseInt(arr[0], 10), parseInt(arr[1], 10) - 1, parseInt(arr[2], 10), 0, 0, 0);
    }
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  }
  function get_real_today_date() {
    var arr = w._wpbc && typeof w._wpbc.get_other_param === 'function' ? w._wpbc.get_other_param('time_local_arr') : null;
    if (arr && arr.length >= 3) {
      return new Date(parseInt(arr[0], 10), parseInt(arr[1], 10) - 1, parseInt(arr[2], 10), 0, 0, 0);
    }
    return get_today_date();
  }
  function days_between(date_a, date_b) {
    return Math.floor((date_a.getTime() - date_b.getTime()) / 86400000);
  }
  function add_days(date, days) {
    var shifted_date = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
    shifted_date.setDate(shifted_date.getDate() + days);
    return shifted_date;
  }
  function date_to_sql(date) {
    var month = String(date.getMonth() + 1);
    var day = String(date.getDate());
    if (month.length < 2) {
      month = '0' + month;
    }
    if (day.length < 2) {
      day = '0' + day;
    }
    return date.getFullYear() + '-' + month + '-' + day;
  }
  function get_sql_date_from_cell(cell) {
    var classes = String(cell.className || '').split(/\s+/);
    var i;
    for (i = 0; i < classes.length; i++) {
      if (classes[i].indexOf('sql_date_') === 0) {
        return classes[i].replace('sql_date_', '');
      }
    }
    return '';
  }
  function unavailable_from_today_applies(cell_date, today_date, value) {
    var minutes;
    var now;
    var unavailable_until;
    if (!value || value === '0') {
      return false;
    }
    if (/m$/.test(value)) {
      minutes = parseInt(value, 10);
      if (!minutes) {
        return false;
      }
      now = new Date();
      unavailable_until = new Date(now.getTime() + (minutes - 1) * 60000);
      unavailable_until = new Date(unavailable_until.getFullYear(), unavailable_until.getMonth(), unavailable_until.getDate(), 0, 0, 0);
      return cell_date.getTime() <= unavailable_until.getTime();
    }
    return days_between(cell_date, today_date) < parseInt(value, 10);
  }
  function get_option_text(selector) {
    var text = $(selector).find('option:selected').text();
    return trim_text(text);
  }
  function get_days_value(value) {
    if (!value || !/d$/.test(value)) {
      return 0;
    }
    return parseInt(value, 10) || 0;
  }
  function time_to_seconds(time) {
    var parts = String(time || '').split(':');
    var hours;
    var mins;
    if (parts.length < 2) {
      return 0;
    }
    hours = Math.max(0, Math.min(24, parseInt(parts[0], 10) || 0));
    mins = hours === 24 ? 0 : Math.max(0, Math.min(59, parseInt(parts[1], 10) || 0));
    return Math.min(86400, hours * 3600 + mins * 60);
  }
  function seconds_to_time(seconds) {
    var hours;
    var mins;
    seconds = Math.max(0, Math.min(86400, parseInt(seconds, 10) || 0));
    hours = Math.floor(seconds / 3600);
    mins = Math.floor(seconds % 3600 / 60);
    return (hours < 10 ? '0' : '') + hours + ':' + (mins < 10 ? '0' : '') + mins;
  }

  /**
   * Return the bounded interval limit for one Working Time editor.
   *
   * @param {jQuery} $weekdays Working Time weekday wrapper.
   * @return {number} Maximum intervals per weekday.
   */
  function get_max_working_time_intervals($weekdays) {
    var configured_limit = parseInt($weekdays.attr('data-max-intervals'), 10);
    var localized_limit = parseInt(cfg.max_working_time_intervals, 10);
    return Math.max(1, Math.min(48, configured_limit || localized_limit || 8));
  }

  /**
   * Read all visible interval controls for one weekday.
   *
   * @param {jQuery} $day_row Weekday row.
   * @return {Object[]} Canonical interval records.
   */
  function collect_working_time_day_intervals($day_row) {
    var intervals = [];
    $day_row.find('[data-wpbc-working-time-interval="1"]').each(function () {
      var $interval = $(this);
      intervals.push({
        start_second: time_to_seconds($interval.find('.wpbc_ag_working_time_start').val()),
        end_second: time_to_seconds($interval.find('.wpbc_ag_working_time_end').val())
      });
    });
    return intervals;
  }

  /**
   * Rebuild dynamic names, IDs, and label associations after a row mutation.
   *
   * @param {jQuery} $day_row Weekday row.
   * @return {void}
   */
  function reindex_working_time_day($day_row) {
    var $weekdays = $day_row.closest('[data-wpbc-working-time-weekdays]');
    var prefix = String($weekdays.attr('data-wpbc-working-time-weekdays') || '');
    var day = parseInt($day_row.attr('data-wpbc-working-time-day'), 10);
    $day_row.find('[data-wpbc-working-time-interval="1"]').each(function (interval_index) {
      var $interval = $(this);
      var start_id = prefix + '_start_' + day + '_' + interval_index;
      var end_id = prefix + '_end_' + day + '_' + interval_index;
      var $labels = $interval.find('label');
      $interval.attr('data-interval-index', interval_index);
      $interval.find('.wpbc_ag_working_time_start').attr('id', start_id).attr('name', prefix + '_start[' + day + '][]');
      $interval.find('.wpbc_ag_working_time_end').attr('id', end_id).attr('name', prefix + '_end[' + day + '][]');
      $labels.eq(0).attr('for', start_id);
      $labels.eq(1).attr('for', end_id);
    });
  }

  /**
   * Refresh one weekday's enabled controls and interval-limit state.
   *
   * @param {jQuery} $day_row Weekday row.
   * @return {void}
   */
  function refresh_working_time_day($day_row) {
    var $weekdays = $day_row.closest('[data-wpbc-working-time-weekdays]');
    var $toggle = $day_row.find('[data-wpbc-working-time-day-toggle="1"]').first();
    var $resource_custom = $day_row.closest('[data-wpbc-working-time-resource-custom="1"]');
    var is_block_disabled = $day_row.closest('.wpbc_ag_working_time_block').hasClass('is-disabled') || $resource_custom.length && !$resource_custom.hasClass('is-visible');
    var is_day_enabled = !is_block_disabled && $toggle.prop('checked');
    var interval_count = $day_row.find('[data-wpbc-working-time-interval="1"]').length;
    var max_intervals = get_max_working_time_intervals($weekdays);
    $day_row.toggleClass('is-enabled', $toggle.prop('checked'));
    $toggle.prop('disabled', is_block_disabled);
    $day_row.find('.wpbc_ag_working_time_start, .wpbc_ag_working_time_end, [data-wpbc-remove-working-time-interval]').prop('disabled', !is_day_enabled);
    $day_row.find('[data-wpbc-add-working-time-interval]').prop('disabled', !is_day_enabled || interval_count >= max_intervals);
  }

  /**
   * Find a non-overlapping one-hour interval proposal.
   *
   * @param {Object[]} intervals Current weekday intervals.
   * @return {Object|null} Proposed interval, or null when the day has no gap.
   */
  function find_working_time_interval_proposal(intervals) {
    var sorted_intervals = intervals.slice().sort(function (first_interval, second_interval) {
      return first_interval.start_second - second_interval.start_second;
    });
    var preferred_start = sorted_intervals.length ? sorted_intervals[sorted_intervals.length - 1].end_second : 9 * 3600;
    var candidates = [];
    var candidate_start;
    for (candidate_start = 0; candidate_start <= 23 * 3600; candidate_start += 1800) {
      if (candidate_start >= preferred_start) {
        candidates.push(candidate_start);
      }
    }
    for (candidate_start = 0; candidate_start < preferred_start && candidate_start <= 23 * 3600; candidate_start += 1800) {
      candidates.push(candidate_start);
    }
    candidate_start = null;
    candidates.some(function (proposed_start) {
      var proposed_end = proposed_start + 3600;
      var overlaps = sorted_intervals.some(function (interval) {
        return proposed_start < interval.end_second && proposed_end > interval.start_second;
      });
      if (proposed_end <= 86400 && !overlaps) {
        candidate_start = proposed_start;
        return true;
      }
      return false;
    });
    return null === candidate_start ? null : {
      start_second: candidate_start,
      end_second: candidate_start + 3600
    };
  }

  /**
   * Append an interval by cloning the server-rendered allow-listed controls.
   *
   * @param {jQuery} $day_row Weekday row.
   * @param {Object} interval Canonical interval record.
   * @return {jQuery} Appended interval node.
   */
  function append_working_time_interval($day_row, interval) {
    var $container = $day_row.find('[data-wpbc-working-time-intervals="1"]').first();
    var $prototype = $container.find('[data-wpbc-working-time-interval="1"]').first();
    var $interval = $prototype.clone(false, false);
    $interval.find('.wpbc_ag_working_time_start').val(seconds_to_time(interval.start_second));
    $interval.find('.wpbc_ag_working_time_end').val(seconds_to_time(interval.end_second));
    $container.append($interval);
    reindex_working_time_day($day_row);
    return $interval;
  }

  /**
   * Add the next available one-hour interval to a weekday.
   *
   * @param {HTMLElement} button Add-interval button.
   * @return {void}
   */
  function add_working_time_interval(button) {
    var $day_row = $(button).closest('[data-wpbc-working-time-day]');
    var $weekdays = $day_row.closest('[data-wpbc-working-time-weekdays]');
    var intervals = collect_working_time_day_intervals($day_row);
    var max_intervals = get_max_working_time_intervals($weekdays);
    var proposal;
    var $interval;
    if (intervals.length >= max_intervals) {
      show_message(cfg.i18n && cfg.i18n.interval_limit || 'No additional one-hour interval is available for this weekday.', 'error', 6000);
      return;
    }
    proposal = find_working_time_interval_proposal(intervals);
    if (!proposal) {
      show_message(cfg.i18n && cfg.i18n.interval_limit || 'No additional one-hour interval is available for this weekday.', 'error', 6000);
      return;
    }
    $interval = append_working_time_interval($day_row, proposal);
    $day_row.find('[data-wpbc-working-time-day-toggle="1"]').prop('checked', true);
    refresh_working_time_day($day_row);
    $interval.find('.wpbc_ag_working_time_start').trigger('focus');
    schedule_preview_refresh();
  }

  /**
   * Remove one weekday interval, closing the weekday when it is the last one.
   *
   * Keeping one disabled interval in the DOM preserves an allow-listed control
   * prototype for reopening the day or adding a later interval.
   *
   * @param {HTMLElement} button Remove-interval button.
   * @return {void}
   */
  function remove_working_time_interval(button) {
    var $button = $(button);
    var $day_row = $button.closest('[data-wpbc-working-time-day]');
    var $intervals = $day_row.find('[data-wpbc-working-time-interval="1"]');
    var $focus_target;
    if ($intervals.length > 1) {
      $button.closest('[data-wpbc-working-time-interval="1"]').remove();
      $focus_target = $day_row.find('[data-wpbc-add-working-time-interval="1"]').first();
    } else {
      $day_row.find('[data-wpbc-working-time-day-toggle="1"]').prop('checked', false);
      $focus_target = $day_row.find('[data-wpbc-working-time-day-toggle="1"]').first();
    }
    reindex_working_time_day($day_row);
    refresh_working_time_day($day_row);
    $focus_target.trigger('focus');
    schedule_preview_refresh();
  }
  function collect_working_time_weekdays(prefix) {
    var $form = get_form();
    var weekdays = {};
    $form.find('[data-wpbc-working-time-weekdays="' + prefix + '"] .wpbc_ag_working_time_row').each(function () {
      var $row = $(this);
      var day = parseInt($row.attr('data-wpbc-working-time-day'), 10);
      weekdays[day] = [];
      if (!$row.find('[data-wpbc-working-time-day-toggle="1"]').prop('checked')) {
        return;
      }
      weekdays[day] = collect_working_time_day_intervals($row);
    });
    return weekdays;
  }
  function set_working_time_weekdays(prefix, weekdays) {
    var $wrap = get_form().find('[data-wpbc-working-time-weekdays="' + prefix + '"]');
    $wrap.find('.wpbc_ag_working_time_row').each(function () {
      var $row = $(this);
      var day = parseInt($row.attr('data-wpbc-working-time-day'), 10);
      var intervals = weekdays && Array.isArray(weekdays[day]) ? weekdays[day] : [];
      var display_intervals = intervals.length ? intervals : [{
        start_second: 32400,
        end_second: 64800
      }];
      var $container = $row.find('[data-wpbc-working-time-intervals="1"]').first();
      var $prototype = $container.find('[data-wpbc-working-time-interval="1"]').first().clone(false, false);
      $container.empty().append($prototype);
      $prototype.find('.wpbc_ag_working_time_start').val(seconds_to_time(display_intervals[0].start_second));
      $prototype.find('.wpbc_ag_working_time_end').val(seconds_to_time(display_intervals[0].end_second));
      display_intervals.slice(1).forEach(function (interval) {
        append_working_time_interval($row, interval);
      });
      $row.find('[data-wpbc-working-time-day-toggle="1"]').prop('checked', intervals.length > 0);
      reindex_working_time_day($row);
    });
  }
  function refresh_working_time_panels() {
    var is_enabled = get_form().find('input[name="booking_working_time_enabled"]').prop('checked');
    var mode = get_form().find('input[name="booking_working_time_resource_mode"]:checked').val() || 'inherit';
    var $resource_custom = get_form().find('[data-wpbc-working-time-resource-custom]');
    $resource_custom.toggleClass('is-visible', mode === 'custom');
    get_form().find('.wpbc_ag_working_time_block').toggleClass('is-disabled', !is_enabled);
    get_form().find('.wpbc_ag_working_time_block').each(function () {
      $(this).find('input, select, button').prop('disabled', !is_enabled);
    });
    get_form().find('[data-wpbc-working-time-day]').each(function () {
      refresh_working_time_day($(this));
    });
  }
  function get_working_time_settings_from_form() {
    var $form = get_form();
    var resourceId = parseInt($form.find('[data-wpbc-working-time-resource-id]').val(), 10) || parseInt($('#wpbc_ag_resource_id').val(), 10) || 0;
    var workingTime = $.extend(true, {}, cfg.settings && cfg.settings.working_time ? cfg.settings.working_time : cfg.default_settings && cfg.default_settings.working_time ? cfg.default_settings.working_time : {});
    if (!workingTime.default) {
      workingTime.default = {};
    }
    if (!workingTime.resources) {
      workingTime.resources = {};
    }
    workingTime.enabled = $form.find('input[name="booking_working_time_enabled"]').prop('checked') ? 'On' : 'Off';
    workingTime.default.weekdays = collect_working_time_weekdays('booking_working_time_default');
    if (resourceId > 0) {
      workingTime.resources[resourceId] = {
        mode: $form.find('input[name="booking_working_time_resource_mode"]:checked').val() || 'inherit',
        weekdays: collect_working_time_weekdays('booking_working_time_resource')
      };
    }
    return workingTime;
  }
  function apply_working_time_settings_to_form(workingTime, resourceId) {
    var resourceSettings;
    workingTime = workingTime || {};
    resourceId = parseInt(resourceId, 10) || parseInt($('#wpbc_ag_resource_id').val(), 10) || 0;
    resourceSettings = workingTime.resources && workingTime.resources[resourceId] ? workingTime.resources[resourceId] : {
      mode: 'inherit',
      weekdays: workingTime.default && workingTime.default.weekdays ? workingTime.default.weekdays : {}
    };
    get_form().find('input[name="booking_working_time_enabled"]').prop('checked', workingTime.enabled === 'On');
    get_form().find('[data-wpbc-working-time-resource-id]').val(resourceId);
    set_working_time_weekdays('booking_working_time_default', workingTime.default && workingTime.default.weekdays ? workingTime.default.weekdays : {});
    get_form().find('input[name="booking_working_time_resource_mode"][value="' + (resourceSettings.mode || 'inherit') + '"]').prop('checked', true);
    set_working_time_weekdays('booking_working_time_resource', resourceSettings.weekdays || (workingTime.default ? workingTime.default.weekdays : {}));
    refresh_working_time_panels();
  }
  function append_working_time_payload(payload) {
    var $form = get_form();
    var defaultDays = [];
    var resourceDays = [];
    var defaultStart = {};
    var defaultEnd = {};
    var resourceStart = {};
    var resourceEnd = {};
    $form.find('[data-wpbc-working-time-weekdays="booking_working_time_default"] .wpbc_ag_working_time_row').each(function () {
      var $row = $(this);
      var day = parseInt($row.attr('data-wpbc-working-time-day'), 10);
      defaultStart[day] = [];
      defaultEnd[day] = [];
      $row.find('[data-wpbc-working-time-interval="1"]').each(function () {
        defaultStart[day].push($(this).find('.wpbc_ag_working_time_start').val() || '09:00');
        defaultEnd[day].push($(this).find('.wpbc_ag_working_time_end').val() || '18:00');
      });
      if ($row.find('[data-wpbc-working-time-day-toggle="1"]').prop('checked')) {
        defaultDays.push(day);
      }
    });
    $form.find('[data-wpbc-working-time-weekdays="booking_working_time_resource"] .wpbc_ag_working_time_row').each(function () {
      var $row = $(this);
      var day = parseInt($row.attr('data-wpbc-working-time-day'), 10);
      resourceStart[day] = [];
      resourceEnd[day] = [];
      $row.find('[data-wpbc-working-time-interval="1"]').each(function () {
        resourceStart[day].push($(this).find('.wpbc_ag_working_time_start').val() || '09:00');
        resourceEnd[day].push($(this).find('.wpbc_ag_working_time_end').val() || '18:00');
      });
      if ($row.find('[data-wpbc-working-time-day-toggle="1"]').prop('checked')) {
        resourceDays.push(day);
      }
    });
    payload.booking_working_time_enabled = $form.find('input[name="booking_working_time_enabled"]').prop('checked') ? 'On' : '';
    payload.booking_working_time_resource_id = $form.find('[data-wpbc-working-time-resource-id]').val() || $('#wpbc_ag_resource_id').val() || '';
    payload.booking_working_time_resource_mode = $form.find('input[name="booking_working_time_resource_mode"]:checked').val() || 'inherit';
    payload.booking_working_time_default_days = defaultDays;
    payload.booking_working_time_default_start = defaultStart;
    payload.booking_working_time_default_end = defaultEnd;
    payload.booking_working_time_resource_days = resourceDays;
    payload.booking_working_time_resource_start = resourceStart;
    payload.booking_working_time_resource_end = resourceEnd;
  }
  function update_wpbc_preview_params(settings) {
    if (!w._wpbc || typeof w._wpbc.set_other_param !== 'function') {
      return;
    }
    w._wpbc.set_other_param('availability__week_days_unavailable', settings.weekdays.concat([999]));
    w._wpbc.set_other_param('availability__available_from_today', is_available_limit_available() ? settings.booking_available_days_num_from_today || '' : '');
    w._wpbc.set_other_param('availability__unavailable_from_today', settings.booking_unavailable_days_num_from_today || '0');
  }
  function update_buffer_preview_note(settings) {
    var $notes = $('[data-wpbc-ag-calendar-notes="1"]').first();
    var $calendar = $('[data-wpbc-ag-calendar-panel="1"]').first();
    var $note = $notes.find('.wpbc_ag_buffer_preview_note');
    var type = settings.booking_unavailable_extra_in_out || '';
    var before_text = '';
    var after_text = '';
    var message = '';
    if (!$notes.length || !$calendar.length) {
      return;
    }
    if (!$note.length) {
      $note = $('<div class="wpbc_ag_buffer_preview_note" aria-live="polite"></div>');
      $notes.append($note);
    }
    if (!is_buffer_available()) {
      $calendar.removeClass('wpbc_ag_preview_buffer_active');
      $note.prop('hidden', true);
      return;
    }
    $calendar.toggleClass('wpbc_ag_preview_buffer_active', !!type);
    if (type === 'm') {
      before_text = get_option_text('[name="booking_unavailable_extra_minutes_in"]') || '-';
      after_text = get_option_text('[name="booking_unavailable_extra_minutes_out"]') || '-';
    } else if (type === 'd') {
      before_text = get_option_text('[name="booking_unavailable_extra_days_in"]') || '-';
      after_text = get_option_text('[name="booking_unavailable_extra_days_out"]') || '-';
    }
    if (type) {
      message = '<strong>' + (cfg.i18n && cfg.i18n.buffer_preview ? cfg.i18n.buffer_preview : 'Buffer preview') + ':</strong> ' + (cfg.i18n && cfg.i18n.before_booking ? cfg.i18n.before_booking : 'Before booking') + ' ' + before_text + ' / ' + (cfg.i18n && cfg.i18n.after_booking ? cfg.i18n.after_booking : 'After booking') + ' ' + after_text;
      if ($note.html() !== message) {
        $note.html(message);
      }
      if ($note.prop('hidden')) {
        $note.prop('hidden', false);
      }
    } else {
      message = cfg.i18n && cfg.i18n.no_buffer ? cfg.i18n.no_buffer : 'No booking buffer is selected.';
      if ($note.text() !== message) {
        $note.text(message);
      }
      if (!$note.prop('hidden')) {
        $note.prop('hidden', true);
      }
    }
  }
  function apply_buffer_days_preview(settings) {
    var $calendar = $('[data-wpbc-ag-calendar-panel="1"]');
    var before_days = get_days_value(settings.booking_unavailable_extra_days_in);
    var after_days = get_days_value(settings.booking_unavailable_extra_days_out);
    var date_cells = {};
    var booked_dates = [];
    if (!is_buffer_available()) {
      return;
    }
    if (settings.booking_unavailable_extra_in_out !== 'd' || !before_days && !after_days) {
      return;
    }
    $calendar.find('.datepick-days-cell').each(function () {
      var $cell = $(this);
      var sql_date = get_sql_date_from_cell(this);
      var cell_date;
      if (!sql_date) {
        return;
      }
      date_cells[sql_date] = $cell;
      if ($cell.hasClass('date_approved') || $cell.hasClass('date2approve')) {
        cell_date = date_from_sql(sql_date);
        if (cell_date) {
          booked_dates.push(cell_date);
        }
      }
    });
    $.each(booked_dates, function (index, booked_date) {
      var offset;
      var target_sql_date;
      var $target_cell;
      for (offset = before_days * -1; offset < 0; offset++) {
        target_sql_date = date_to_sql(add_days(booked_date, offset));
        $target_cell = date_cells[target_sql_date];
        if ($target_cell && !$target_cell.hasClass('date_approved') && !$target_cell.hasClass('date2approve')) {
          remember_preview_origin($target_cell);
          $target_cell.addClass('date_user_unavailable wpbc_ag_preview_unavailable wpbc_ag_preview_buffer_unavailable buffer_unavailable');
          $target_cell.attr('data-wpbc-ag-preview-reason', 'wpbc_ag_preview_buffer_unavailable');
        }
      }
      for (offset = 1; offset <= after_days; offset++) {
        target_sql_date = date_to_sql(add_days(booked_date, offset));
        $target_cell = date_cells[target_sql_date];
        if ($target_cell && !$target_cell.hasClass('date_approved') && !$target_cell.hasClass('date2approve')) {
          remember_preview_origin($target_cell);
          $target_cell.addClass('date_user_unavailable wpbc_ag_preview_unavailable wpbc_ag_preview_buffer_unavailable buffer_unavailable');
          $target_cell.attr('data-wpbc-ag-preview-reason', 'wpbc_ag_preview_buffer_unavailable');
        }
      }
    });
  }
  function remember_preview_origin($cell) {
    if (typeof $cell.attr('data-wpbc-ag-original-date-user-unavailable') === 'undefined') {
      $cell.attr('data-wpbc-ag-original-date-user-unavailable', $cell.hasClass('date_user_unavailable') ? '1' : '0');
    }
  }
  function clear_preview_cell($cell) {
    var had_date_user_unavailable = $cell.attr('data-wpbc-ag-original-date-user-unavailable') === '1';
    $cell.removeClass(preview_unavailable_classes);
    $cell.removeAttr('data-wpbc-ag-preview-reason');
    $cell.removeAttr('data-wpbc-ag-original-date-user-unavailable');
    if (!had_date_user_unavailable) {
      $cell.removeClass('date_user_unavailable');
    }
  }
  function apply_calendar_preview() {
    var settings = collect_settings();
    var today_date = get_real_today_date();
    var available_limit = is_available_limit_available() ? parseInt(settings.booking_available_days_num_from_today || '0', 10) : 0;
    var $calendar = $('[data-wpbc-ag-calendar-panel="1"]');
    update_wpbc_preview_params(settings);
    update_buffer_preview_note(settings);
    $calendar.find('.datepick-days-cell').each(function () {
      var cell = this;
      var $cell = $(cell);
      var sql_date = get_sql_date_from_cell(cell);
      var cell_date = date_from_sql(sql_date);
      var make_unavailable = false;
      var reason_class = '';
      var previous_reason = $cell.attr('data-wpbc-ag-preview-reason') || '';
      var had_general_preview = !!previous_reason || $cell.hasClass('wpbc_ag_preview_unavailable') || $cell.hasClass('weekday_unavailable') || $cell.hasClass('from_today_unavailable') || $cell.hasClass('limit_available_from_today') || $cell.hasClass('buffer_unavailable');
      if (!cell_date) {
        return;
      }
      if (settings.weekdays.indexOf(cell_date.getDay()) > -1) {
        make_unavailable = true;
        reason_class = 'wpbc_ag_preview_weekday_unavailable';
      }
      if (unavailable_from_today_applies(cell_date, today_date, settings.booking_unavailable_days_num_from_today)) {
        make_unavailable = true;
        reason_class = 'wpbc_ag_preview_from_today_unavailable';
      }
      if (available_limit > 0 && days_between(cell_date, today_date) >= available_limit) {
        make_unavailable = true;
        reason_class = 'wpbc_ag_preview_limit_available_from_today';
      }
      if (make_unavailable) {
        if (previous_reason !== reason_class) {
          if (had_general_preview) {
            clear_preview_cell($cell);
          }
          remember_preview_origin($cell);
          $cell.addClass('date_user_unavailable wpbc_ag_preview_unavailable ' + reason_class);
          $cell.attr('data-wpbc-ag-preview-reason', reason_class);
        }
      } else if (had_general_preview) {
        clear_preview_cell($cell);
      }
    });
    apply_buffer_days_preview(settings);
  }
  function queue_preview_refresh() {
    if (preview_frame) {
      return;
    }
    if (w.requestAnimationFrame) {
      preview_frame = w.requestAnimationFrame(function () {
        preview_frame = 0;
        apply_calendar_preview();
      });
    } else {
      preview_frame = w.setTimeout(function () {
        preview_frame = 0;
        apply_calendar_preview();
      }, 0);
    }
  }
  function schedule_preview_refresh(delay) {
    clearTimeout(preview_timer);
    delay = parseInt(delay, 10) || 0;
    if (delay > 0) {
      preview_timer = setTimeout(queue_preview_refresh, delay);
      return;
    }
    queue_preview_refresh();
  }
  function update_hints(hints) {
    if (!hints) {
      return;
    }
    if (typeof hints.booking_unavailable_days_num_from_today__hint !== 'undefined') {
      $('[data-wpbc-ag-hint="booking_unavailable_days_num_from_today"]').html('<span class="wpbc_ag_hint_unavailable">' + $('[data-wpbc-ag-hint="booking_unavailable_days_num_from_today"] .wpbc_ag_hint_unavailable').first().text() + '</span>' + hints.booking_unavailable_days_num_from_today__hint);
    }
    if (typeof hints.booking_available_days_num_from_today__hint !== 'undefined') {
      $('[data-wpbc-ag-hint="booking_available_days_num_from_today"]').html('<span class="wpbc_ag_hint_available">' + $('[data-wpbc-ag-hint="booking_available_days_num_from_today"] .wpbc_ag_hint_available').first().text() + '</span>' + hints.booking_available_days_num_from_today__hint);
    }
  }
  function show_message(message, type, duration) {
    if (typeof w.wpbc_admin_show_message === 'function') {
      w.wpbc_admin_show_message(message, type || 'info', duration || 2000, false);
    } else {
      w.alert(message);
    }
  }
  function set_busy($button, busy) {
    var busy_text;
    if (!$button || !$button.length) {
      return;
    }
    if (busy) {
      if (!$button.data('wpbc-ag-original-html')) {
        $button.data('wpbc-ag-original-html', $button.html());
      }
      busy_text = $button.data('wpbc-u-busy-text') || cfg.i18n && cfg.i18n.saving || 'Saving...';
      $button.addClass('wpbc_ag_is_saving').attr('aria-busy', 'true').html('<i class="menu_icon icon-1x wpbc_icn_rotate_right wpbc_spin"></i><span class="in-button-text">&nbsp;&nbsp;' + busy_text + '</span>');
    } else {
      $button.removeClass('wpbc_ag_is_saving').removeAttr('aria-busy');
      if ($button.data('wpbc-ag-original-html')) {
        $button.html($button.data('wpbc-ag-original-html'));
      }
    }
  }
  function replace_calendar_panel(html) {
    var $holder = $('<div />').append($.parseHTML(html, document, true));
    var $new_panel = $holder.find('[data-wpbc-ag-calendar-panel="1"]').first();
    var $old_panel = $('[data-wpbc-ag-calendar-panel="1"]').first();
    var $scripts;
    if (!$new_panel.length || !$old_panel.length) {
      return;
    }
    $scripts = $new_panel.find('script').remove();
    $old_panel.replaceWith($new_panel);
    $scripts.each(function () {
      var code = this.text || this.textContent || this.innerHTML || '';
      var src = this.src || '';
      if (src) {
        $.ajax({
          url: src,
          dataType: 'script',
          cache: true
        });
      } else if (code) {
        $.globalEval(code);
      }
    });
  }
  function set_calendar_loading(is_loading) {
    var $calendar = $('[data-wpbc-ag-calendar-panel="1"]').first();
    var loading_text = cfg.i18n && cfg.i18n.loading ? cfg.i18n.loading : 'Loading';
    var $loading;
    if (!$calendar.length) {
      return;
    }
    if (is_loading) {
      $loading = $calendar.find('.wpbc_calendar_loading').first();
      if (!$loading.length) {
        $loading = $('<div class="wpbc_calendar_loading wpbc_ag_calendar_loading">' + '<span class="wpbc_icn_autorenew wpbc_spin"></span>&nbsp;&nbsp;' + '<span></span>' + '</div>');
        $loading.find('span').last().text(loading_text + '...');
        $calendar.append($loading);
      }
      $calendar.addClass('is-loading').attr('aria-busy', 'true');
    } else {
      $calendar.removeClass('is-loading').removeAttr('aria-busy');
      $calendar.find('.wpbc_calendar_loading').remove();
    }
  }
  function get_preview_payload() {
    return {
      action: cfg.preview_action || 'WPBC_AJX_AVAILABILITY_GENERAL_PREVIEW',
      nonce: cfg.nonce || '',
      resource_id: $('#wpbc_ag_resource_id').val() || '',
      months_count: $('#wpbc_ag_months_count').val() || ''
    };
  }
  function load_calendar_preview() {
    var $calendar = $('[data-wpbc-ag-calendar-panel="1"]').first();
    var current_preview_ajax;
    if (!cfg.ajax_url) {
      show_message(cfg.i18n && cfg.i18n.preview_failed || 'Unable to refresh calendar preview.', 'error', 10000);
      return;
    }
    if (preview_ajax && preview_ajax.readyState !== 4) {
      preview_ajax.abort();
    }
    set_calendar_loading(true);
    current_preview_ajax = $.ajax({
      url: cfg.ajax_url,
      method: 'POST',
      dataType: 'json',
      data: get_preview_payload()
    });
    preview_ajax = current_preview_ajax;
    current_preview_ajax.done(function (response) {
      if (!response || !response.success || !response.data || !response.data.html) {
        show_message(response && response.data && response.data.message || cfg.i18n && cfg.i18n.preview_failed || 'Unable to refresh calendar preview.', 'error', 10000);
        return;
      }
      replace_calendar_panel(response.data.html);
      $('[data-wpbc-ag-page="1"]').attr('data-wpbc-ag-resource-id', response.data.resource_id || '');
      observe_calendar_changes();
      schedule_preview_refresh();
      setTimeout(schedule_preview_refresh, 600);
    }).fail(function (jq_xhr, text_status) {
      if (text_status !== 'abort') {
        show_message(cfg.i18n && cfg.i18n.preview_failed || 'Unable to refresh calendar preview.', 'error', 10000);
      }
    }).always(function () {
      if (preview_ajax === current_preview_ajax) {
        set_calendar_loading(false);
      }
    });
  }
  function save_settings(button) {
    var $button = $(button);
    var settings = collect_settings();
    var payload = $.extend({}, settings, {
      action: cfg.action || 'WPBC_AJX_AVAILABILITY_GENERAL_SAVE',
      nonce: cfg.nonce || '',
      booking_unavailable_days: settings.weekdays
    });
    append_working_time_payload(payload);
    if (!cfg.ajax_url) {
      show_message(cfg.i18n && cfg.i18n.save_failed || 'Unable to save general availability settings.', 'error', 10000);
      return;
    }
    set_busy($button, true);
    $.ajax({
      url: cfg.ajax_url,
      method: 'POST',
      dataType: 'json',
      data: payload
    }).done(function (response) {
      if (!response || !response.success) {
        show_message(response && response.data && response.data.message || cfg.i18n && cfg.i18n.save_failed || 'Unable to save general availability settings.', 'error', 10000);
        return;
      }
      if (response.data && response.data.settings && response.data.settings.hints) {
        update_hints(response.data.settings.hints);
      }
      if (response.data && response.data.settings) {
        cfg.settings = response.data.settings;
        if (response.data.settings.working_time) {
          apply_working_time_settings_to_form(response.data.settings.working_time, $('#wpbc_ag_resource_id').val());
        }
      }
      load_calendar_preview();
      document.dispatchEvent(new CustomEvent('wpbc:availability-general:settings-saved', {
        detail: {
          settings: response.data && response.data.settings ? response.data.settings : {}
        }
      }));
      show_message(response.data && response.data.message || cfg.i18n && cfg.i18n.saved || 'General availability settings updated.', 'success', 2000);
    }).fail(function (jq_xhr) {
      var response_message = jq_xhr && jq_xhr.responseJSON && jq_xhr.responseJSON.data && jq_xhr.responseJSON.data.message ? jq_xhr.responseJSON.data.message : '';
      show_message(response_message || cfg.i18n && cfg.i18n.save_failed || 'Unable to save general availability settings.', 'error', 10000);
    }).always(function () {
      set_busy($button, false);
    });
  }
  function reset_settings(button) {
    var confirm_message = cfg.i18n && cfg.i18n.reset_confirm || 'Reset general availability settings to default values?';
    var default_settings = cfg.default_settings || {
      weekdays: [],
      booking_unavailable_days_num_from_today: '0',
      booking_available_days_num_from_today: '',
      booking_unavailable_extra_in_out: '',
      booking_unavailable_extra_minutes_in: '',
      booking_unavailable_extra_minutes_out: '',
      booking_unavailable_extra_days_in: '',
      booking_unavailable_extra_days_out: '',
      working_time: {}
    };
    if (!w.confirm(confirm_message)) {
      return;
    }
    apply_settings_to_form(default_settings);
    load_calendar_preview();
    show_message(cfg.i18n && cfg.i18n.reset_applied || 'Default availability settings are ready for preview. Click Save Changes to apply them.', 'success', 4000);
  }
  function observe_calendar_changes() {
    var target = document.querySelector('[data-wpbc-ag-calendar-panel="1"]');
    if (!target || !w.MutationObserver) {
      return;
    }
    if (observer) {
      observer.disconnect();
    }
    observer = new MutationObserver(schedule_preview_refresh);
    observer.observe(target, {
      childList: true,
      subtree: true
    });
  }
  $(document).on('click', '.wpbc_ag_rightbar_tabs [role="tab"]', function () {
    switch_panel($(this));
  });
  $(document).on('click', '.wpbc_ag_rightbar_panels .group__header', function () {
    toggle_group($(this));
  });
  $(document).on('submit', '[data-wpbc-ag-preview-toolbar="1"]', function (event) {
    event.preventDefault();
    load_calendar_preview();
  });
  $(document).on('change', '#wpbc_ag_resource_id, #wpbc_ag_months_count', load_calendar_preview);
  $(document).on('change', '#wpbc_ag_resource_id', function () {
    cfg.settings = cfg.settings || {};
    cfg.settings.working_time = get_working_time_settings_from_form();
    apply_working_time_settings_to_form(cfg.settings.working_time, $(this).val());
  });
  $(document).on('input change', '[data-wpbc-ag-range-for]', function () {
    sync_select_from_range(this);
    schedule_preview_refresh();
  });
  $(document).on('change', '[data-wpbc-ag-settings-form="1"] select', function () {
    sync_range_from_select(this);
  });
  $(document).on('click', '[data-wpbc-ag-stepper]', function () {
    step_select_value(this);
  });
  $(document).on('change', 'input[name="booking_unavailable_extra_in_out"]', function () {
    refresh_buffer_fields();
    schedule_preview_refresh();
  });
  $(document).on('change', 'input[name="booking_working_time_enabled"]', refresh_working_time_panels);
  $(document).on('change', 'input[name="booking_working_time_resource_mode"]', refresh_working_time_panels);
  $(document).on('change', '[data-wpbc-working-time-day-toggle="1"]', function () {
    refresh_working_time_day($(this).closest('[data-wpbc-working-time-day]'));
  });
  $(document).on('click', '[data-wpbc-add-working-time-interval="1"]', function () {
    add_working_time_interval(this);
  });
  $(document).on('click', '[data-wpbc-remove-working-time-interval="1"]', function () {
    remove_working_time_interval(this);
  });
  $(document).on('change', '[data-wpbc-ag-settings-form="1"] input, [data-wpbc-ag-settings-form="1"] select', schedule_preview_refresh);
  $(document).on('submit', '[data-wpbc-ag-settings-form="1"]', function (event) {
    event.preventDefault();
    save_settings($('[data-wpbc-ag-save="1"]').first());
  });
  $(document).on('click', '[data-wpbc-ag-save="1"]', function () {
    save_settings(this);
  });
  $(document).on('click', '[data-wpbc-ag-reset="1"]', function () {
    reset_settings(this);
  });
  $(document).ready(function () {
    apply_working_time_settings_to_form(cfg.settings && cfg.settings.working_time || cfg.default_settings && cfg.default_settings.working_time || {}, $('#wpbc_ag_resource_id').val());
    apply_open_section_from_url();
    refresh_buffer_fields();
    sync_all_ranges();
    observe_calendar_changes();
    schedule_preview_refresh();
    setTimeout(schedule_preview_refresh, 600);
  });
})(jQuery, window);
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5jbHVkZXMvcGFnZS1hdmFpbGFiaWxpdHktZ2VuZXJhbC9fb3V0L2F2YWlsYWJpbGl0eV9nZW5lcmFsX3BhZ2UuanMiLCJuYW1lcyI6WyIkIiwidyIsImNmZyIsIndwYmNfYXZhaWxhYmlsaXR5X2dlbmVyYWxfcGFnZSIsInByZXZpZXdfdGltZXIiLCJwcmV2aWV3X2ZyYW1lIiwicHJldmlld19hamF4Iiwib2JzZXJ2ZXIiLCJwcmV2aWV3X3VuYXZhaWxhYmxlX2NsYXNzZXMiLCJ0cmltX3RleHQiLCJ2YWx1ZSIsIlN0cmluZyIsInRyaW0iLCJzd2l0Y2hfcGFuZWwiLCIkdGFiIiwicGFuZWxfaWQiLCJhdHRyIiwiJHRhYnMiLCJjbG9zZXN0IiwiZmluZCIsIiRwYW5lbHMiLCJyZW1vdmVBdHRyIiwidG9nZ2xlX2dyb3VwIiwiJGJ1dHRvbiIsIiRncm91cCIsIiRmaWVsZHMiLCJpc19vcGVuIiwiaGFzQ2xhc3MiLCJ0b2dnbGVDbGFzcyIsInByb3AiLCJjbG9zZV9ncm91cCIsInJlbW92ZUNsYXNzIiwib3Blbl9ncm91cCIsImdyb3VwX25hbWUiLCJpc19leGNsdXNpdmUiLCJsZW5ndGgiLCJzaWJsaW5ncyIsImVhY2giLCJhZGRDbGFzcyIsInNjcm9sbF90b19ncm91cCIsIiRzY3JvbGxfcGFyZW50Iiwic2Nyb2xsX3BhcmVudF9lbCIsImdyb3VwX2VsIiwic2Nyb2xsX3RvcCIsInBhcmVudF9yZWN0IiwiZ3JvdXBfcmVjdCIsInBhcmVudHMiLCIkY2FuZGlkYXRlIiwib3ZlcmZsb3dfeSIsImNzcyIsInRlc3QiLCJzY3JvbGxIZWlnaHQiLCJjbGllbnRIZWlnaHQiLCJmaXJzdCIsImdldCIsInNjcm9sbEludG9WaWV3IiwiYmxvY2siLCJnZXRCb3VuZGluZ0NsaWVudFJlY3QiLCJzY3JvbGxUb3AiLCJ0b3AiLCJzdG9wIiwiYW5pbWF0ZSIsIk1hdGgiLCJtYXgiLCJhcHBseV9vcGVuX3NlY3Rpb25fZnJvbV91cmwiLCJzZWN0aW9uX2dyb3VwcyIsIndlZWtkYXlzIiwiZnJvbV90b2RheSIsImJ1ZmZlciIsIndvcmtpbmdfdGltZSIsIm9wZW5fc2VjdGlvbiIsImluZGV4IiwiZGVsYXkiLCJzZXRUaW1lb3V0IiwicmVmcmVzaF9idWZmZXJfZmllbGRzIiwidmFsIiwiJHBhbmVsIiwiZGF0YSIsImlzX2J1ZmZlcl9hdmFpbGFibGUiLCJpc19hdmFpbGFibGVfbGltaXRfYXZhaWxhYmxlIiwic3luY19yYW5nZV9mcm9tX3NlbGVjdCIsInNlbGVjdCIsIiRzZWxlY3QiLCJuYW1lIiwic2VsZWN0ZWRfaW5kZXgiLCJzZWxlY3RlZF90ZXh0IiwidGV4dCIsIiRyYW5nZSIsIiR2YWx1ZSIsInN5bmNfc2VsZWN0X2Zyb21fcmFuZ2UiLCJyYW5nZSIsInBhcnNlSW50Iiwic3luY19hbGxfcmFuZ2VzIiwic3RlcF9zZWxlY3RfdmFsdWUiLCJidXR0b24iLCJzdGVwIiwiY3VycmVudF9pbmRleCIsIm5leHRfaW5kZXgiLCJtaW4iLCJ0cmlnZ2VyIiwiZ2V0X2Zvcm0iLCJjb2xsZWN0X3NldHRpbmdzIiwiJGZvcm0iLCJwdXNoIiwiYm9va2luZ191bmF2YWlsYWJsZV9kYXlzX251bV9mcm9tX3RvZGF5IiwiYm9va2luZ19hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheSIsImJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfaW5fb3V0IiwiYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9taW51dGVzX2luIiwiYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9taW51dGVzX291dCIsImJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfZGF5c19pbiIsImJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfZGF5c19vdXQiLCJnZXRfd29ya2luZ190aW1lX3NldHRpbmdzX2Zyb21fZm9ybSIsInNldF9zZWxlY3RfdmFsdWUiLCIkZmllbGQiLCJhcHBseV9zZXR0aW5nc190b19mb3JtIiwic2V0dGluZ3MiLCJkYXlfbnVtIiwiYXBwbHlfd29ya2luZ190aW1lX3NldHRpbmdzX3RvX2Zvcm0iLCJzY2hlZHVsZV9wcmV2aWV3X3JlZnJlc2giLCJkYXRlX2Zyb21fc3FsIiwic3FsX2RhdGUiLCJwYXJ0cyIsInNwbGl0IiwiRGF0ZSIsImdldF90b2RheV9kYXRlIiwiYXJyIiwiX3dwYmMiLCJnZXRfb3RoZXJfcGFyYW0iLCJub3ciLCJnZXRGdWxsWWVhciIsImdldE1vbnRoIiwiZ2V0RGF0ZSIsImdldF9yZWFsX3RvZGF5X2RhdGUiLCJkYXlzX2JldHdlZW4iLCJkYXRlX2EiLCJkYXRlX2IiLCJmbG9vciIsImdldFRpbWUiLCJhZGRfZGF5cyIsImRhdGUiLCJkYXlzIiwic2hpZnRlZF9kYXRlIiwic2V0RGF0ZSIsImRhdGVfdG9fc3FsIiwibW9udGgiLCJkYXkiLCJnZXRfc3FsX2RhdGVfZnJvbV9jZWxsIiwiY2VsbCIsImNsYXNzZXMiLCJjbGFzc05hbWUiLCJpIiwiaW5kZXhPZiIsInJlcGxhY2UiLCJ1bmF2YWlsYWJsZV9mcm9tX3RvZGF5X2FwcGxpZXMiLCJjZWxsX2RhdGUiLCJ0b2RheV9kYXRlIiwibWludXRlcyIsInVuYXZhaWxhYmxlX3VudGlsIiwiZ2V0X29wdGlvbl90ZXh0Iiwic2VsZWN0b3IiLCJnZXRfZGF5c192YWx1ZSIsInRpbWVfdG9fc2Vjb25kcyIsInRpbWUiLCJob3VycyIsIm1pbnMiLCJzZWNvbmRzX3RvX3RpbWUiLCJzZWNvbmRzIiwiZ2V0X21heF93b3JraW5nX3RpbWVfaW50ZXJ2YWxzIiwiJHdlZWtkYXlzIiwiY29uZmlndXJlZF9saW1pdCIsImxvY2FsaXplZF9saW1pdCIsIm1heF93b3JraW5nX3RpbWVfaW50ZXJ2YWxzIiwiY29sbGVjdF93b3JraW5nX3RpbWVfZGF5X2ludGVydmFscyIsIiRkYXlfcm93IiwiaW50ZXJ2YWxzIiwiJGludGVydmFsIiwic3RhcnRfc2Vjb25kIiwiZW5kX3NlY29uZCIsInJlaW5kZXhfd29ya2luZ190aW1lX2RheSIsInByZWZpeCIsImludGVydmFsX2luZGV4Iiwic3RhcnRfaWQiLCJlbmRfaWQiLCIkbGFiZWxzIiwiZXEiLCJyZWZyZXNoX3dvcmtpbmdfdGltZV9kYXkiLCIkdG9nZ2xlIiwiJHJlc291cmNlX2N1c3RvbSIsImlzX2Jsb2NrX2Rpc2FibGVkIiwiaXNfZGF5X2VuYWJsZWQiLCJpbnRlcnZhbF9jb3VudCIsIm1heF9pbnRlcnZhbHMiLCJmaW5kX3dvcmtpbmdfdGltZV9pbnRlcnZhbF9wcm9wb3NhbCIsInNvcnRlZF9pbnRlcnZhbHMiLCJzbGljZSIsInNvcnQiLCJmaXJzdF9pbnRlcnZhbCIsInNlY29uZF9pbnRlcnZhbCIsInByZWZlcnJlZF9zdGFydCIsImNhbmRpZGF0ZXMiLCJjYW5kaWRhdGVfc3RhcnQiLCJzb21lIiwicHJvcG9zZWRfc3RhcnQiLCJwcm9wb3NlZF9lbmQiLCJvdmVybGFwcyIsImludGVydmFsIiwiYXBwZW5kX3dvcmtpbmdfdGltZV9pbnRlcnZhbCIsIiRjb250YWluZXIiLCIkcHJvdG90eXBlIiwiY2xvbmUiLCJhcHBlbmQiLCJhZGRfd29ya2luZ190aW1lX2ludGVydmFsIiwicHJvcG9zYWwiLCJzaG93X21lc3NhZ2UiLCJpMThuIiwiaW50ZXJ2YWxfbGltaXQiLCJyZW1vdmVfd29ya2luZ190aW1lX2ludGVydmFsIiwiJGludGVydmFscyIsIiRmb2N1c190YXJnZXQiLCJyZW1vdmUiLCJjb2xsZWN0X3dvcmtpbmdfdGltZV93ZWVrZGF5cyIsIiRyb3ciLCJzZXRfd29ya2luZ190aW1lX3dlZWtkYXlzIiwiJHdyYXAiLCJBcnJheSIsImlzQXJyYXkiLCJkaXNwbGF5X2ludGVydmFscyIsImVtcHR5IiwiZm9yRWFjaCIsInJlZnJlc2hfd29ya2luZ190aW1lX3BhbmVscyIsImlzX2VuYWJsZWQiLCJtb2RlIiwicmVzb3VyY2VJZCIsIndvcmtpbmdUaW1lIiwiZXh0ZW5kIiwiZGVmYXVsdF9zZXR0aW5ncyIsImRlZmF1bHQiLCJyZXNvdXJjZXMiLCJlbmFibGVkIiwicmVzb3VyY2VTZXR0aW5ncyIsImFwcGVuZF93b3JraW5nX3RpbWVfcGF5bG9hZCIsInBheWxvYWQiLCJkZWZhdWx0RGF5cyIsInJlc291cmNlRGF5cyIsImRlZmF1bHRTdGFydCIsImRlZmF1bHRFbmQiLCJyZXNvdXJjZVN0YXJ0IiwicmVzb3VyY2VFbmQiLCJib29raW5nX3dvcmtpbmdfdGltZV9lbmFibGVkIiwiYm9va2luZ193b3JraW5nX3RpbWVfcmVzb3VyY2VfaWQiLCJib29raW5nX3dvcmtpbmdfdGltZV9yZXNvdXJjZV9tb2RlIiwiYm9va2luZ193b3JraW5nX3RpbWVfZGVmYXVsdF9kYXlzIiwiYm9va2luZ193b3JraW5nX3RpbWVfZGVmYXVsdF9zdGFydCIsImJvb2tpbmdfd29ya2luZ190aW1lX2RlZmF1bHRfZW5kIiwiYm9va2luZ193b3JraW5nX3RpbWVfcmVzb3VyY2VfZGF5cyIsImJvb2tpbmdfd29ya2luZ190aW1lX3Jlc291cmNlX3N0YXJ0IiwiYm9va2luZ193b3JraW5nX3RpbWVfcmVzb3VyY2VfZW5kIiwidXBkYXRlX3dwYmNfcHJldmlld19wYXJhbXMiLCJzZXRfb3RoZXJfcGFyYW0iLCJjb25jYXQiLCJ1cGRhdGVfYnVmZmVyX3ByZXZpZXdfbm90ZSIsIiRub3RlcyIsIiRjYWxlbmRhciIsIiRub3RlIiwidHlwZSIsImJlZm9yZV90ZXh0IiwiYWZ0ZXJfdGV4dCIsIm1lc3NhZ2UiLCJidWZmZXJfcHJldmlldyIsImJlZm9yZV9ib29raW5nIiwiYWZ0ZXJfYm9va2luZyIsImh0bWwiLCJub19idWZmZXIiLCJhcHBseV9idWZmZXJfZGF5c19wcmV2aWV3IiwiYmVmb3JlX2RheXMiLCJhZnRlcl9kYXlzIiwiZGF0ZV9jZWxscyIsImJvb2tlZF9kYXRlcyIsIiRjZWxsIiwiYm9va2VkX2RhdGUiLCJvZmZzZXQiLCJ0YXJnZXRfc3FsX2RhdGUiLCIkdGFyZ2V0X2NlbGwiLCJyZW1lbWJlcl9wcmV2aWV3X29yaWdpbiIsImNsZWFyX3ByZXZpZXdfY2VsbCIsImhhZF9kYXRlX3VzZXJfdW5hdmFpbGFibGUiLCJhcHBseV9jYWxlbmRhcl9wcmV2aWV3IiwiYXZhaWxhYmxlX2xpbWl0IiwibWFrZV91bmF2YWlsYWJsZSIsInJlYXNvbl9jbGFzcyIsInByZXZpb3VzX3JlYXNvbiIsImhhZF9nZW5lcmFsX3ByZXZpZXciLCJnZXREYXkiLCJxdWV1ZV9wcmV2aWV3X3JlZnJlc2giLCJyZXF1ZXN0QW5pbWF0aW9uRnJhbWUiLCJjbGVhclRpbWVvdXQiLCJ1cGRhdGVfaGludHMiLCJoaW50cyIsImJvb2tpbmdfdW5hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheV9faGludCIsImJvb2tpbmdfYXZhaWxhYmxlX2RheXNfbnVtX2Zyb21fdG9kYXlfX2hpbnQiLCJkdXJhdGlvbiIsIndwYmNfYWRtaW5fc2hvd19tZXNzYWdlIiwiYWxlcnQiLCJzZXRfYnVzeSIsImJ1c3kiLCJidXN5X3RleHQiLCJzYXZpbmciLCJyZXBsYWNlX2NhbGVuZGFyX3BhbmVsIiwiJGhvbGRlciIsInBhcnNlSFRNTCIsImRvY3VtZW50IiwiJG5ld19wYW5lbCIsIiRvbGRfcGFuZWwiLCIkc2NyaXB0cyIsInJlcGxhY2VXaXRoIiwiY29kZSIsInRleHRDb250ZW50IiwiaW5uZXJIVE1MIiwic3JjIiwiYWpheCIsInVybCIsImRhdGFUeXBlIiwiY2FjaGUiLCJnbG9iYWxFdmFsIiwic2V0X2NhbGVuZGFyX2xvYWRpbmciLCJpc19sb2FkaW5nIiwibG9hZGluZ190ZXh0IiwibG9hZGluZyIsIiRsb2FkaW5nIiwibGFzdCIsImdldF9wcmV2aWV3X3BheWxvYWQiLCJhY3Rpb24iLCJwcmV2aWV3X2FjdGlvbiIsIm5vbmNlIiwicmVzb3VyY2VfaWQiLCJtb250aHNfY291bnQiLCJsb2FkX2NhbGVuZGFyX3ByZXZpZXciLCJjdXJyZW50X3ByZXZpZXdfYWpheCIsImFqYXhfdXJsIiwicHJldmlld19mYWlsZWQiLCJyZWFkeVN0YXRlIiwiYWJvcnQiLCJtZXRob2QiLCJkb25lIiwicmVzcG9uc2UiLCJzdWNjZXNzIiwib2JzZXJ2ZV9jYWxlbmRhcl9jaGFuZ2VzIiwiZmFpbCIsImpxX3hociIsInRleHRfc3RhdHVzIiwiYWx3YXlzIiwic2F2ZV9zZXR0aW5ncyIsImJvb2tpbmdfdW5hdmFpbGFibGVfZGF5cyIsInNhdmVfZmFpbGVkIiwiZGlzcGF0Y2hFdmVudCIsIkN1c3RvbUV2ZW50IiwiZGV0YWlsIiwic2F2ZWQiLCJyZXNwb25zZV9tZXNzYWdlIiwicmVzcG9uc2VKU09OIiwicmVzZXRfc2V0dGluZ3MiLCJjb25maXJtX21lc3NhZ2UiLCJyZXNldF9jb25maXJtIiwiY29uZmlybSIsInJlc2V0X2FwcGxpZWQiLCJ0YXJnZXQiLCJxdWVyeVNlbGVjdG9yIiwiTXV0YXRpb25PYnNlcnZlciIsImRpc2Nvbm5lY3QiLCJvYnNlcnZlIiwiY2hpbGRMaXN0Iiwic3VidHJlZSIsIm9uIiwiZXZlbnQiLCJwcmV2ZW50RGVmYXVsdCIsInJlYWR5IiwialF1ZXJ5Iiwid2luZG93Il0sInNvdXJjZXMiOlsiaW5jbHVkZXMvcGFnZS1hdmFpbGFiaWxpdHktZ2VuZXJhbC9fc3JjL2F2YWlsYWJpbGl0eV9nZW5lcmFsX3BhZ2UuanMiXSwic291cmNlc0NvbnRlbnQiOlsiLyoqXHJcbiAqIEdlbmVyYWwgQXZhaWxhYmlsaXR5IFVJLlxyXG4gKi9cclxuKCBmdW5jdGlvbiAoICQsIHcgKSB7XHJcblx0J3VzZSBzdHJpY3QnO1xyXG5cclxuXHR2YXIgY2ZnID0gdy53cGJjX2F2YWlsYWJpbGl0eV9nZW5lcmFsX3BhZ2UgfHwge307XHJcblx0dmFyIHByZXZpZXdfdGltZXIgPSAwO1xyXG5cdHZhciBwcmV2aWV3X2ZyYW1lID0gMDtcclxuXHR2YXIgcHJldmlld19hamF4ID0gbnVsbDtcclxuXHR2YXIgb2JzZXJ2ZXIgPSBudWxsO1xyXG5cdHZhciBwcmV2aWV3X3VuYXZhaWxhYmxlX2NsYXNzZXMgPSAnd3BiY19hZ19wcmV2aWV3X3VuYXZhaWxhYmxlIHdwYmNfYWdfcHJldmlld193ZWVrZGF5X3VuYXZhaWxhYmxlIHdwYmNfYWdfcHJldmlld19mcm9tX3RvZGF5X3VuYXZhaWxhYmxlIHdwYmNfYWdfcHJldmlld19saW1pdF9hdmFpbGFibGVfZnJvbV90b2RheSB3cGJjX2FnX3ByZXZpZXdfYnVmZmVyX3VuYXZhaWxhYmxlIHdlZWtkYXlfdW5hdmFpbGFibGUgZnJvbV90b2RheV91bmF2YWlsYWJsZSBsaW1pdF9hdmFpbGFibGVfZnJvbV90b2RheSBidWZmZXJfdW5hdmFpbGFibGUnO1xyXG5cclxuXHRmdW5jdGlvbiB0cmltX3RleHQoIHZhbHVlICkge1xyXG5cdFx0cmV0dXJuIFN0cmluZyggdmFsdWUgfHwgJycgKS50cmltKCk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzd2l0Y2hfcGFuZWwoICR0YWIgKSB7XHJcblx0XHR2YXIgcGFuZWxfaWQgPSAkdGFiLmF0dHIoICdhcmlhLWNvbnRyb2xzJyApO1xyXG5cdFx0dmFyICR0YWJzID0gJHRhYi5jbG9zZXN0KCAnLndwYmNfYWdfcmlnaHRiYXJfdGFicycgKS5maW5kKCAnW3JvbGU9XCJ0YWJcIl0nICk7XHJcblx0XHR2YXIgJHBhbmVscyA9ICQoICcud3BiY19hZ19yaWdodGJhcl9wYW5lbHMgW3JvbGU9XCJ0YWJwYW5lbFwiXScgKTtcclxuXHJcblx0XHQkdGFicy5hdHRyKCAnYXJpYS1zZWxlY3RlZCcsICdmYWxzZScgKTtcclxuXHRcdCR0YWIuYXR0ciggJ2FyaWEtc2VsZWN0ZWQnLCAndHJ1ZScgKTtcclxuXHJcblx0XHQkcGFuZWxzLmF0dHIoICdoaWRkZW4nLCAnaGlkZGVuJyApLmF0dHIoICdhcmlhLWhpZGRlbicsICd0cnVlJyApO1xyXG5cdFx0JCggJyMnICsgcGFuZWxfaWQgKS5yZW1vdmVBdHRyKCAnaGlkZGVuJyApLmF0dHIoICdhcmlhLWhpZGRlbicsICdmYWxzZScgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHRvZ2dsZV9ncm91cCggJGJ1dHRvbiApIHtcclxuXHRcdHZhciAkZ3JvdXAgPSAkYnV0dG9uLmNsb3Nlc3QoICcud3BiY191aV9fY29sbGFwc2libGVfZ3JvdXAnICk7XHJcblx0XHR2YXIgJGZpZWxkcyA9ICRncm91cC5maW5kKCAnPiAuZ3JvdXBfX2ZpZWxkcycgKTtcclxuXHRcdHZhciBpc19vcGVuID0gJGdyb3VwLmhhc0NsYXNzKCAnaXMtb3BlbicgKTtcclxuXHJcblx0XHQkZ3JvdXAudG9nZ2xlQ2xhc3MoICdpcy1vcGVuJywgISBpc19vcGVuICk7XHJcblx0XHQkYnV0dG9uLmF0dHIoICdhcmlhLWV4cGFuZGVkJywgaXNfb3BlbiA/ICdmYWxzZScgOiAndHJ1ZScgKTtcclxuXHRcdCRmaWVsZHMucHJvcCggJ2hpZGRlbicsIGlzX29wZW4gKS5hdHRyKCAnYXJpYS1oaWRkZW4nLCBpc19vcGVuID8gJ3RydWUnIDogJ2ZhbHNlJyApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gY2xvc2VfZ3JvdXAoICRncm91cCApIHtcclxuXHRcdHZhciAkYnV0dG9uID0gJGdyb3VwLmZpbmQoICc+IC5ncm91cF9faGVhZGVyJyApO1xyXG5cdFx0dmFyICRmaWVsZHMgPSAkZ3JvdXAuZmluZCggJz4gLmdyb3VwX19maWVsZHMnICk7XHJcblxyXG5cdFx0JGdyb3VwLnJlbW92ZUNsYXNzKCAnaXMtb3BlbicgKTtcclxuXHRcdCRidXR0b24uYXR0ciggJ2FyaWEtZXhwYW5kZWQnLCAnZmFsc2UnICk7XHJcblx0XHQkZmllbGRzLnByb3AoICdoaWRkZW4nLCB0cnVlICkuYXR0ciggJ2FyaWEtaGlkZGVuJywgJ3RydWUnICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBvcGVuX2dyb3VwKCBncm91cF9uYW1lLCBpc19leGNsdXNpdmUgKSB7XHJcblx0XHR2YXIgJGdyb3VwID0gJCggJy53cGJjX3VpX19jb2xsYXBzaWJsZV9ncm91cFtkYXRhLWdyb3VwPVwiJyArIGdyb3VwX25hbWUgKyAnXCJdJyApO1xyXG5cdFx0dmFyICRidXR0b24gPSAkZ3JvdXAuZmluZCggJz4gLmdyb3VwX19oZWFkZXInICk7XHJcblx0XHR2YXIgJGZpZWxkcyA9ICRncm91cC5maW5kKCAnPiAuZ3JvdXBfX2ZpZWxkcycgKTtcclxuXHJcblx0XHRpZiAoICEgJGdyb3VwLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggaXNfZXhjbHVzaXZlICkge1xyXG5cdFx0XHQkZ3JvdXAuc2libGluZ3MoICcud3BiY191aV9fY29sbGFwc2libGVfZ3JvdXAnICkuZWFjaCggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdGNsb3NlX2dyb3VwKCAkKCB0aGlzICkgKTtcclxuXHRcdFx0fSApO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRncm91cC5hZGRDbGFzcyggJ2lzLW9wZW4nICk7XHJcblx0XHQkYnV0dG9uLmF0dHIoICdhcmlhLWV4cGFuZGVkJywgJ3RydWUnICk7XHJcblx0XHQkZmllbGRzLnByb3AoICdoaWRkZW4nLCBmYWxzZSApLmF0dHIoICdhcmlhLWhpZGRlbicsICdmYWxzZScgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHNjcm9sbF90b19ncm91cCggZ3JvdXBfbmFtZSApIHtcclxuXHRcdHZhciAkZ3JvdXAgPSAkKCAnLndwYmNfdWlfX2NvbGxhcHNpYmxlX2dyb3VwW2RhdGEtZ3JvdXA9XCInICsgZ3JvdXBfbmFtZSArICdcIl0nICk7XHJcblx0XHR2YXIgJHNjcm9sbF9wYXJlbnQgPSAkKCk7XHJcblx0XHR2YXIgc2Nyb2xsX3BhcmVudF9lbDtcclxuXHRcdHZhciBncm91cF9lbDtcclxuXHRcdHZhciBzY3JvbGxfdG9wO1xyXG5cdFx0dmFyIHBhcmVudF9yZWN0O1xyXG5cdFx0dmFyIGdyb3VwX3JlY3Q7XHJcblxyXG5cdFx0aWYgKCAhICRncm91cC5sZW5ndGggKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHQkZ3JvdXAucGFyZW50cygpLmVhY2goIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0dmFyICRjYW5kaWRhdGUgPSAkKCB0aGlzICk7XHJcblx0XHRcdHZhciBvdmVyZmxvd195ID0gJGNhbmRpZGF0ZS5jc3MoICdvdmVyZmxvdy15JyApO1xyXG5cclxuXHRcdFx0aWYgKFxyXG5cdFx0XHRcdCRjYW5kaWRhdGUuaGFzQ2xhc3MoICdzaW1wbGViYXItY29udGVudC13cmFwcGVyJyApXHJcblx0XHRcdFx0fHwgKFxyXG5cdFx0XHRcdFx0LyhhdXRvfHNjcm9sbCkvLnRlc3QoIG92ZXJmbG93X3kgKVxyXG5cdFx0XHRcdFx0JiYgdGhpcy5zY3JvbGxIZWlnaHQgPiB0aGlzLmNsaWVudEhlaWdodFxyXG5cdFx0XHRcdClcclxuXHRcdFx0KSB7XHJcblx0XHRcdFx0JHNjcm9sbF9wYXJlbnQgPSAkY2FuZGlkYXRlO1xyXG5cdFx0XHRcdHJldHVybiBmYWxzZTtcclxuXHRcdFx0fVxyXG5cdFx0fSApO1xyXG5cclxuXHRcdGlmICggISAkc2Nyb2xsX3BhcmVudC5sZW5ndGggKSB7XHJcblx0XHRcdCRzY3JvbGxfcGFyZW50ID0gJGdyb3VwLmNsb3Nlc3QoICcud3BiY191aV9lbF9fdmVydF9yaWdodF9iYXJfX2NvbnRlbnQnICkuZmluZCggJy5zaW1wbGViYXItY29udGVudC13cmFwcGVyJyApLmZpcnN0KCk7XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCAhICRzY3JvbGxfcGFyZW50Lmxlbmd0aCApIHtcclxuXHRcdFx0JGdyb3VwLmdldCggMCApLnNjcm9sbEludG9WaWV3KCB7IGJsb2NrOiAnbmVhcmVzdCcgfSApO1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0c2Nyb2xsX3BhcmVudF9lbCA9ICRzY3JvbGxfcGFyZW50LmdldCggMCApO1xyXG5cdFx0Z3JvdXBfZWwgICAgICAgICA9ICRncm91cC5nZXQoIDAgKTtcclxuXHRcdHBhcmVudF9yZWN0ICAgICAgPSBzY3JvbGxfcGFyZW50X2VsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG5cdFx0Z3JvdXBfcmVjdCAgICAgICA9IGdyb3VwX2VsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG5cdFx0c2Nyb2xsX3RvcCAgICAgICA9ICRzY3JvbGxfcGFyZW50LnNjcm9sbFRvcCgpICsgZ3JvdXBfcmVjdC50b3AgLSBwYXJlbnRfcmVjdC50b3AgLSAxMDtcclxuXHJcblx0XHQkc2Nyb2xsX3BhcmVudC5zdG9wKCkuYW5pbWF0ZSggeyBzY3JvbGxUb3A6IE1hdGgubWF4KCAwLCBzY3JvbGxfdG9wICkgfSwgMTgwICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBhcHBseV9vcGVuX3NlY3Rpb25fZnJvbV91cmwoKSB7XHJcblx0XHR2YXIgc2VjdGlvbl9ncm91cHMgPSB7XHJcblx0XHRcdHdlZWtkYXlzOiAnZ2VuZXJhbC1hdmFpbGFiaWxpdHktd2Vla2RheXMnLFxyXG5cdFx0XHRmcm9tX3RvZGF5OiAnZ2VuZXJhbC1hdmFpbGFiaWxpdHktZnJvbS10b2RheScsXHJcblx0XHRcdGJ1ZmZlcjogJ2dlbmVyYWwtYXZhaWxhYmlsaXR5LWJ1ZmZlcicsXHJcblx0XHRcdHdvcmtpbmdfdGltZTogJ2dlbmVyYWwtYXZhaWxhYmlsaXR5LXdvcmtpbmctdGltZSdcclxuXHRcdH07XHJcblx0XHR2YXIgZ3JvdXBfbmFtZSA9IHNlY3Rpb25fZ3JvdXBzWyBjZmcub3Blbl9zZWN0aW9uIF0gfHwgJyc7XHJcblxyXG5cdFx0aWYgKCAnJyA9PT0gZ3JvdXBfbmFtZSApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdG9wZW5fZ3JvdXAoIGdyb3VwX25hbWUsIHRydWUgKTtcclxuXHRcdCQuZWFjaCggWyAxMjAsIDY1MCBdLCBmdW5jdGlvbiAoIGluZGV4LCBkZWxheSApIHtcclxuXHRcdFx0c2V0VGltZW91dCggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdHNjcm9sbF90b19ncm91cCggZ3JvdXBfbmFtZSApO1xyXG5cdFx0XHR9LCBkZWxheSApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gcmVmcmVzaF9idWZmZXJfZmllbGRzKCkge1xyXG5cdFx0dmFyIHZhbHVlID0gJCggJ2lucHV0W25hbWU9XCJib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX2luX291dFwiXTpjaGVja2VkJyApLnZhbCgpIHx8ICcnO1xyXG5cclxuXHRcdCQoICcud3BiY19hZ19idWZmZXJfZmllbGRzJyApLmVhY2goIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0dmFyICRwYW5lbCA9ICQoIHRoaXMgKTtcclxuXHRcdFx0JHBhbmVsLnRvZ2dsZUNsYXNzKCAnaXMtdmlzaWJsZScsICRwYW5lbC5kYXRhKCAnYnVmZmVyLXBhbmVsJyApID09PSB2YWx1ZSApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gaXNfYnVmZmVyX2F2YWlsYWJsZSgpIHtcclxuXHRcdHJldHVybiAhICggY2ZnLmlzX2J1ZmZlcl9hdmFpbGFibGUgPT09IGZhbHNlIHx8IGNmZy5pc19idWZmZXJfYXZhaWxhYmxlID09PSAnZmFsc2UnIHx8IGNmZy5pc19idWZmZXJfYXZhaWxhYmxlID09PSAwIHx8IGNmZy5pc19idWZmZXJfYXZhaWxhYmxlID09PSAnMCcgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGlzX2F2YWlsYWJsZV9saW1pdF9hdmFpbGFibGUoKSB7XHJcblx0XHRyZXR1cm4gISAoIGNmZy5pc19hdmFpbGFibGVfbGltaXRfYXZhaWxhYmxlID09PSBmYWxzZSB8fCBjZmcuaXNfYXZhaWxhYmxlX2xpbWl0X2F2YWlsYWJsZSA9PT0gJ2ZhbHNlJyB8fCBjZmcuaXNfYXZhaWxhYmxlX2xpbWl0X2F2YWlsYWJsZSA9PT0gMCB8fCBjZmcuaXNfYXZhaWxhYmxlX2xpbWl0X2F2YWlsYWJsZSA9PT0gJzAnICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzeW5jX3JhbmdlX2Zyb21fc2VsZWN0KCBzZWxlY3QgKSB7XHJcblx0XHR2YXIgJHNlbGVjdCA9ICQoIHNlbGVjdCApO1xyXG5cdFx0dmFyIG5hbWUgPSAkc2VsZWN0LmF0dHIoICduYW1lJyApO1xyXG5cdFx0dmFyIHNlbGVjdGVkX2luZGV4ID0gJHNlbGVjdC5wcm9wKCAnc2VsZWN0ZWRJbmRleCcgKTtcclxuXHRcdHZhciBzZWxlY3RlZF90ZXh0ID0gdHJpbV90ZXh0KCAkc2VsZWN0LmZpbmQoICdvcHRpb246c2VsZWN0ZWQnICkudGV4dCgpICk7XHJcblx0XHR2YXIgJHJhbmdlID0gJCggJ1tkYXRhLXdwYmMtYWctcmFuZ2UtZm9yPVwiJyArIG5hbWUgKyAnXCJdJyApO1xyXG5cdFx0dmFyICR2YWx1ZSA9ICQoICdbZGF0YS13cGJjLWFnLXJhbmdlLXZhbHVlLWZvcj1cIicgKyBuYW1lICsgJ1wiXScgKTtcclxuXHJcblx0XHRpZiAoICEgJHJhbmdlLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRyYW5nZS52YWwoIHNlbGVjdGVkX2luZGV4IDwgMCA/IDAgOiBzZWxlY3RlZF9pbmRleCApO1xyXG5cdFx0JHZhbHVlLnRleHQoIHNlbGVjdGVkX3RleHQgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHN5bmNfc2VsZWN0X2Zyb21fcmFuZ2UoIHJhbmdlICkge1xyXG5cdFx0dmFyICRyYW5nZSA9ICQoIHJhbmdlICk7XHJcblx0XHR2YXIgbmFtZSA9ICRyYW5nZS5hdHRyKCAnZGF0YS13cGJjLWFnLXJhbmdlLWZvcicgKTtcclxuXHRcdHZhciAkc2VsZWN0ID0gJCggJ1tuYW1lPVwiJyArIG5hbWUgKyAnXCJdJyApO1xyXG5cdFx0dmFyIGluZGV4ID0gcGFyc2VJbnQoICRyYW5nZS52YWwoKSwgMTAgKSB8fCAwO1xyXG5cclxuXHRcdGlmICggISAkc2VsZWN0Lmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRzZWxlY3QucHJvcCggJ3NlbGVjdGVkSW5kZXgnLCBpbmRleCApO1xyXG5cdFx0c3luY19yYW5nZV9mcm9tX3NlbGVjdCggJHNlbGVjdCApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc3luY19hbGxfcmFuZ2VzKCkge1xyXG5cdFx0JCggJ1tkYXRhLXdwYmMtYWctcmFuZ2UtZm9yXScgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHZhciBuYW1lID0gJCggdGhpcyApLmF0dHIoICdkYXRhLXdwYmMtYWctcmFuZ2UtZm9yJyApO1xyXG5cdFx0XHRzeW5jX3JhbmdlX2Zyb21fc2VsZWN0KCAkKCAnW25hbWU9XCInICsgbmFtZSArICdcIl0nICkuZmlyc3QoKSApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc3RlcF9zZWxlY3RfdmFsdWUoIGJ1dHRvbiApIHtcclxuXHRcdHZhciAkYnV0dG9uID0gJCggYnV0dG9uICk7XHJcblx0XHR2YXIgbmFtZSA9ICRidXR0b24uYXR0ciggJ2RhdGEtd3BiYy1hZy1zdGVwcGVyJyApO1xyXG5cdFx0dmFyIHN0ZXAgPSBwYXJzZUludCggJGJ1dHRvbi5hdHRyKCAnZGF0YS1zdGVwJyApLCAxMCApIHx8IDA7XHJcblx0XHR2YXIgJHNlbGVjdCA9ICQoICdbbmFtZT1cIicgKyBuYW1lICsgJ1wiXScgKS5maXJzdCgpO1xyXG5cdFx0dmFyIGN1cnJlbnRfaW5kZXg7XHJcblx0XHR2YXIgbmV4dF9pbmRleDtcclxuXHJcblx0XHRpZiAoICEgJHNlbGVjdC5sZW5ndGggfHwgJHNlbGVjdC5wcm9wKCAnZGlzYWJsZWQnICkgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRjdXJyZW50X2luZGV4ID0gJHNlbGVjdC5wcm9wKCAnc2VsZWN0ZWRJbmRleCcgKTtcclxuXHRcdG5leHRfaW5kZXggPSBNYXRoLm1heCggMCwgTWF0aC5taW4oICRzZWxlY3QuZmluZCggJ29wdGlvbicgKS5sZW5ndGggLSAxLCBjdXJyZW50X2luZGV4ICsgc3RlcCApICk7XHJcblxyXG5cdFx0aWYgKCBuZXh0X2luZGV4ID09PSBjdXJyZW50X2luZGV4ICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0JHNlbGVjdC5wcm9wKCAnc2VsZWN0ZWRJbmRleCcsIG5leHRfaW5kZXggKS50cmlnZ2VyKCAnY2hhbmdlJyApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gZ2V0X2Zvcm0oKSB7XHJcblx0XHRyZXR1cm4gJCggJ1tkYXRhLXdwYmMtYWctc2V0dGluZ3MtZm9ybT1cIjFcIl0nICkuZmlyc3QoKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGNvbGxlY3Rfc2V0dGluZ3MoKSB7XHJcblx0XHR2YXIgJGZvcm0gPSBnZXRfZm9ybSgpO1xyXG5cdFx0dmFyIHdlZWtkYXlzID0gW107XHJcblxyXG5cdFx0JGZvcm0uZmluZCggJ2lucHV0W25hbWU9XCJib29raW5nX3VuYXZhaWxhYmxlX2RheXNbXVwiXTpjaGVja2VkJyApLmVhY2goIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0d2Vla2RheXMucHVzaCggcGFyc2VJbnQoIHRoaXMudmFsdWUsIDEwICkgKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHRyZXR1cm4ge1xyXG5cdFx0XHR3ZWVrZGF5czogd2Vla2RheXMsXHJcblx0XHRcdGJvb2tpbmdfdW5hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheTogJGZvcm0uZmluZCggJ1tuYW1lPVwiYm9va2luZ191bmF2YWlsYWJsZV9kYXlzX251bV9mcm9tX3RvZGF5XCJdJyApLnZhbCgpIHx8ICcwJyxcclxuXHRcdFx0Ym9va2luZ19hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheTogJGZvcm0uZmluZCggJ1tuYW1lPVwiYm9va2luZ19hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheVwiXScgKS52YWwoKSB8fCAnJyxcclxuXHRcdFx0Ym9va2luZ191bmF2YWlsYWJsZV9leHRyYV9pbl9vdXQ6ICRmb3JtLmZpbmQoICdbbmFtZT1cImJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfaW5fb3V0XCJdOmNoZWNrZWQnICkudmFsKCkgfHwgJycsXHJcblx0XHRcdGJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfbWludXRlc19pbjogJGZvcm0uZmluZCggJ1tuYW1lPVwiYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9taW51dGVzX2luXCJdJyApLnZhbCgpIHx8ICcnLFxyXG5cdFx0XHRib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX21pbnV0ZXNfb3V0OiAkZm9ybS5maW5kKCAnW25hbWU9XCJib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX21pbnV0ZXNfb3V0XCJdJyApLnZhbCgpIHx8ICcnLFxyXG5cdFx0XHRib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX2RheXNfaW46ICRmb3JtLmZpbmQoICdbbmFtZT1cImJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfZGF5c19pblwiXScgKS52YWwoKSB8fCAnJyxcclxuXHRcdFx0Ym9va2luZ191bmF2YWlsYWJsZV9leHRyYV9kYXlzX291dDogJGZvcm0uZmluZCggJ1tuYW1lPVwiYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9kYXlzX291dFwiXScgKS52YWwoKSB8fCAnJyxcclxuXHRcdFx0d29ya2luZ190aW1lOiBnZXRfd29ya2luZ190aW1lX3NldHRpbmdzX2Zyb21fZm9ybSgpXHJcblx0XHR9O1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc2V0X3NlbGVjdF92YWx1ZSggbmFtZSwgdmFsdWUgKSB7XHJcblx0XHR2YXIgJGZpZWxkID0gZ2V0X2Zvcm0oKS5maW5kKCAnW25hbWU9XCInICsgbmFtZSArICdcIl0nICkuZmlyc3QoKTtcclxuXHJcblx0XHRpZiAoICEgJGZpZWxkLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRmaWVsZC52YWwoIHZhbHVlICk7XHJcblx0XHRpZiAoIFN0cmluZyggJGZpZWxkLnZhbCgpICkgIT09IFN0cmluZyggdmFsdWUgKSApIHtcclxuXHRcdFx0JGZpZWxkLnByb3AoICdzZWxlY3RlZEluZGV4JywgMCApO1xyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gYXBwbHlfc2V0dGluZ3NfdG9fZm9ybSggc2V0dGluZ3MgKSB7XHJcblx0XHR2YXIgJGZvcm0gPSBnZXRfZm9ybSgpO1xyXG5cdFx0dmFyIHdlZWtkYXlzID0gc2V0dGluZ3MgJiYgc2V0dGluZ3Mud2Vla2RheXMgPyBzZXR0aW5ncy53ZWVrZGF5cyA6IFtdO1xyXG5cclxuXHRcdGlmICggISAkZm9ybS5sZW5ndGggfHwgISBzZXR0aW5ncyApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRmb3JtLmZpbmQoICdpbnB1dFtuYW1lPVwiYm9va2luZ191bmF2YWlsYWJsZV9kYXlzW11cIl0nICkucHJvcCggJ2NoZWNrZWQnLCBmYWxzZSApO1xyXG5cdFx0JC5lYWNoKCB3ZWVrZGF5cywgZnVuY3Rpb24gKCBpbmRleCwgZGF5X251bSApIHtcclxuXHRcdFx0JGZvcm0uZmluZCggJ2lucHV0W25hbWU9XCJib29raW5nX3VuYXZhaWxhYmxlX2RheXNbXVwiXVt2YWx1ZT1cIicgKyBwYXJzZUludCggZGF5X251bSwgMTAgKSArICdcIl0nICkucHJvcCggJ2NoZWNrZWQnLCB0cnVlICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0c2V0X3NlbGVjdF92YWx1ZSggJ2Jvb2tpbmdfdW5hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheScsIHNldHRpbmdzLmJvb2tpbmdfdW5hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheSB8fCAnMCcgKTtcclxuXHRcdHNldF9zZWxlY3RfdmFsdWUoICdib29raW5nX2F2YWlsYWJsZV9kYXlzX251bV9mcm9tX3RvZGF5Jywgc2V0dGluZ3MuYm9va2luZ19hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheSB8fCAnJyApO1xyXG5cdFx0c2V0X3NlbGVjdF92YWx1ZSggJ2Jvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfbWludXRlc19pbicsIHNldHRpbmdzLmJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfbWludXRlc19pbiB8fCAnJyApO1xyXG5cdFx0c2V0X3NlbGVjdF92YWx1ZSggJ2Jvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfbWludXRlc19vdXQnLCBzZXR0aW5ncy5ib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX21pbnV0ZXNfb3V0IHx8ICcnICk7XHJcblx0XHRzZXRfc2VsZWN0X3ZhbHVlKCAnYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9kYXlzX2luJywgc2V0dGluZ3MuYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9kYXlzX2luIHx8ICcnICk7XHJcblx0XHRzZXRfc2VsZWN0X3ZhbHVlKCAnYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9kYXlzX291dCcsIHNldHRpbmdzLmJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfZGF5c19vdXQgfHwgJycgKTtcclxuXHJcblx0XHQkZm9ybS5maW5kKCAnaW5wdXRbbmFtZT1cImJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfaW5fb3V0XCJdJyApLnByb3AoICdjaGVja2VkJywgZmFsc2UgKTtcclxuXHRcdCRmb3JtLmZpbmQoICdpbnB1dFtuYW1lPVwiYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9pbl9vdXRcIl1bdmFsdWU9XCInICsgKCBzZXR0aW5ncy5ib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX2luX291dCB8fCAnJyApICsgJ1wiXScgKS5wcm9wKCAnY2hlY2tlZCcsIHRydWUgKTtcclxuXHRcdGFwcGx5X3dvcmtpbmdfdGltZV9zZXR0aW5nc190b19mb3JtKCBzZXR0aW5ncy53b3JraW5nX3RpbWUgfHwge30sICQoICcjd3BiY19hZ19yZXNvdXJjZV9pZCcgKS52YWwoKSApO1xyXG5cclxuXHRcdHJlZnJlc2hfYnVmZmVyX2ZpZWxkcygpO1xyXG5cdFx0c3luY19hbGxfcmFuZ2VzKCk7XHJcblx0XHRzY2hlZHVsZV9wcmV2aWV3X3JlZnJlc2goKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGRhdGVfZnJvbV9zcWwoIHNxbF9kYXRlICkge1xyXG5cdFx0dmFyIHBhcnRzID0gU3RyaW5nKCBzcWxfZGF0ZSB8fCAnJyApLnNwbGl0KCAnLScgKTtcclxuXHRcdGlmICggcGFydHMubGVuZ3RoICE9PSAzICkge1xyXG5cdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdH1cclxuXHRcdHJldHVybiBuZXcgRGF0ZSggcGFyc2VJbnQoIHBhcnRzWzBdLCAxMCApLCBwYXJzZUludCggcGFydHNbMV0sIDEwICkgLSAxLCBwYXJzZUludCggcGFydHNbMl0sIDEwICksIDAsIDAsIDAgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF90b2RheV9kYXRlKCkge1xyXG5cdFx0dmFyIGFyciA9IHcuX3dwYmMgJiYgdHlwZW9mIHcuX3dwYmMuZ2V0X290aGVyX3BhcmFtID09PSAnZnVuY3Rpb24nID8gdy5fd3BiYy5nZXRfb3RoZXJfcGFyYW0oICd0b2RheV9hcnInICkgOiBudWxsO1xyXG5cdFx0aWYgKCBhcnIgJiYgYXJyLmxlbmd0aCA+PSAzICkge1xyXG5cdFx0XHRyZXR1cm4gbmV3IERhdGUoIHBhcnNlSW50KCBhcnJbMF0sIDEwICksIHBhcnNlSW50KCBhcnJbMV0sIDEwICkgLSAxLCBwYXJzZUludCggYXJyWzJdLCAxMCApLCAwLCAwLCAwICk7XHJcblx0XHR9XHJcblx0XHR2YXIgbm93ID0gbmV3IERhdGUoKTtcclxuXHRcdHJldHVybiBuZXcgRGF0ZSggbm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpLCAwLCAwLCAwICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfcmVhbF90b2RheV9kYXRlKCkge1xyXG5cdFx0dmFyIGFyciA9IHcuX3dwYmMgJiYgdHlwZW9mIHcuX3dwYmMuZ2V0X290aGVyX3BhcmFtID09PSAnZnVuY3Rpb24nID8gdy5fd3BiYy5nZXRfb3RoZXJfcGFyYW0oICd0aW1lX2xvY2FsX2FycicgKSA6IG51bGw7XHJcblx0XHRpZiAoIGFyciAmJiBhcnIubGVuZ3RoID49IDMgKSB7XHJcblx0XHRcdHJldHVybiBuZXcgRGF0ZSggcGFyc2VJbnQoIGFyclswXSwgMTAgKSwgcGFyc2VJbnQoIGFyclsxXSwgMTAgKSAtIDEsIHBhcnNlSW50KCBhcnJbMl0sIDEwICksIDAsIDAsIDAgKTtcclxuXHRcdH1cclxuXHRcdHJldHVybiBnZXRfdG9kYXlfZGF0ZSgpO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gZGF5c19iZXR3ZWVuKCBkYXRlX2EsIGRhdGVfYiApIHtcclxuXHRcdHJldHVybiBNYXRoLmZsb29yKCAoIGRhdGVfYS5nZXRUaW1lKCkgLSBkYXRlX2IuZ2V0VGltZSgpICkgLyA4NjQwMDAwMCApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gYWRkX2RheXMoIGRhdGUsIGRheXMgKSB7XHJcblx0XHR2YXIgc2hpZnRlZF9kYXRlID0gbmV3IERhdGUoIGRhdGUuZ2V0RnVsbFllYXIoKSwgZGF0ZS5nZXRNb250aCgpLCBkYXRlLmdldERhdGUoKSwgMCwgMCwgMCApO1xyXG5cdFx0c2hpZnRlZF9kYXRlLnNldERhdGUoIHNoaWZ0ZWRfZGF0ZS5nZXREYXRlKCkgKyBkYXlzICk7XHJcblx0XHRyZXR1cm4gc2hpZnRlZF9kYXRlO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gZGF0ZV90b19zcWwoIGRhdGUgKSB7XHJcblx0XHR2YXIgbW9udGggPSBTdHJpbmcoIGRhdGUuZ2V0TW9udGgoKSArIDEgKTtcclxuXHRcdHZhciBkYXkgPSBTdHJpbmcoIGRhdGUuZ2V0RGF0ZSgpICk7XHJcblxyXG5cdFx0aWYgKCBtb250aC5sZW5ndGggPCAyICkge1xyXG5cdFx0XHRtb250aCA9ICcwJyArIG1vbnRoO1xyXG5cdFx0fVxyXG5cdFx0aWYgKCBkYXkubGVuZ3RoIDwgMiApIHtcclxuXHRcdFx0ZGF5ID0gJzAnICsgZGF5O1xyXG5cdFx0fVxyXG5cclxuXHRcdHJldHVybiBkYXRlLmdldEZ1bGxZZWFyKCkgKyAnLScgKyBtb250aCArICctJyArIGRheTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF9zcWxfZGF0ZV9mcm9tX2NlbGwoIGNlbGwgKSB7XHJcblx0XHR2YXIgY2xhc3NlcyA9IFN0cmluZyggY2VsbC5jbGFzc05hbWUgfHwgJycgKS5zcGxpdCggL1xccysvICk7XHJcblx0XHR2YXIgaTtcclxuXHRcdGZvciAoIGkgPSAwOyBpIDwgY2xhc3Nlcy5sZW5ndGg7IGkrKyApIHtcclxuXHRcdFx0aWYgKCBjbGFzc2VzW2ldLmluZGV4T2YoICdzcWxfZGF0ZV8nICkgPT09IDAgKSB7XHJcblx0XHRcdFx0cmV0dXJuIGNsYXNzZXNbaV0ucmVwbGFjZSggJ3NxbF9kYXRlXycsICcnICk7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHRcdHJldHVybiAnJztcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHVuYXZhaWxhYmxlX2Zyb21fdG9kYXlfYXBwbGllcyggY2VsbF9kYXRlLCB0b2RheV9kYXRlLCB2YWx1ZSApIHtcclxuXHRcdHZhciBtaW51dGVzO1xyXG5cdFx0dmFyIG5vdztcclxuXHRcdHZhciB1bmF2YWlsYWJsZV91bnRpbDtcclxuXHJcblx0XHRpZiAoICEgdmFsdWUgfHwgdmFsdWUgPT09ICcwJyApIHtcclxuXHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggL20kLy50ZXN0KCB2YWx1ZSApICkge1xyXG5cdFx0XHRtaW51dGVzID0gcGFyc2VJbnQoIHZhbHVlLCAxMCApO1xyXG5cdFx0XHRpZiAoICEgbWludXRlcyApIHtcclxuXHRcdFx0XHRyZXR1cm4gZmFsc2U7XHJcblx0XHRcdH1cclxuXHRcdFx0bm93ID0gbmV3IERhdGUoKTtcclxuXHRcdFx0dW5hdmFpbGFibGVfdW50aWwgPSBuZXcgRGF0ZSggbm93LmdldFRpbWUoKSArICggKCBtaW51dGVzIC0gMSApICogNjAwMDAgKSApO1xyXG5cdFx0XHR1bmF2YWlsYWJsZV91bnRpbCA9IG5ldyBEYXRlKCB1bmF2YWlsYWJsZV91bnRpbC5nZXRGdWxsWWVhcigpLCB1bmF2YWlsYWJsZV91bnRpbC5nZXRNb250aCgpLCB1bmF2YWlsYWJsZV91bnRpbC5nZXREYXRlKCksIDAsIDAsIDAgKTtcclxuXHRcdFx0cmV0dXJuIGNlbGxfZGF0ZS5nZXRUaW1lKCkgPD0gdW5hdmFpbGFibGVfdW50aWwuZ2V0VGltZSgpO1xyXG5cdFx0fVxyXG5cclxuXHRcdHJldHVybiBkYXlzX2JldHdlZW4oIGNlbGxfZGF0ZSwgdG9kYXlfZGF0ZSApIDwgcGFyc2VJbnQoIHZhbHVlLCAxMCApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gZ2V0X29wdGlvbl90ZXh0KCBzZWxlY3RvciApIHtcclxuXHRcdHZhciB0ZXh0ID0gJCggc2VsZWN0b3IgKS5maW5kKCAnb3B0aW9uOnNlbGVjdGVkJyApLnRleHQoKTtcclxuXHRcdHJldHVybiB0cmltX3RleHQoIHRleHQgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF9kYXlzX3ZhbHVlKCB2YWx1ZSApIHtcclxuXHRcdGlmICggISB2YWx1ZSB8fCAhIC9kJC8udGVzdCggdmFsdWUgKSApIHtcclxuXHRcdFx0cmV0dXJuIDA7XHJcblx0XHR9XHJcblx0XHRyZXR1cm4gcGFyc2VJbnQoIHZhbHVlLCAxMCApIHx8IDA7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiB0aW1lX3RvX3NlY29uZHMoIHRpbWUgKSB7XHJcblx0XHR2YXIgcGFydHMgPSBTdHJpbmcoIHRpbWUgfHwgJycgKS5zcGxpdCggJzonICk7XHJcblx0XHR2YXIgaG91cnM7XHJcblx0XHR2YXIgbWlucztcclxuXHJcblx0XHRpZiAoIHBhcnRzLmxlbmd0aCA8IDIgKSB7XHJcblx0XHRcdHJldHVybiAwO1xyXG5cdFx0fVxyXG5cclxuXHRcdGhvdXJzID0gTWF0aC5tYXgoIDAsIE1hdGgubWluKCAyNCwgcGFyc2VJbnQoIHBhcnRzWzBdLCAxMCApIHx8IDAgKSApO1xyXG5cdFx0bWlucyA9IGhvdXJzID09PSAyNCA/IDAgOiBNYXRoLm1heCggMCwgTWF0aC5taW4oIDU5LCBwYXJzZUludCggcGFydHNbMV0sIDEwICkgfHwgMCApICk7XHJcblxyXG5cdFx0cmV0dXJuIE1hdGgubWluKCA4NjQwMCwgKCBob3VycyAqIDM2MDAgKSArICggbWlucyAqIDYwICkgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHNlY29uZHNfdG9fdGltZSggc2Vjb25kcyApIHtcblx0XHR2YXIgaG91cnM7XHJcblx0XHR2YXIgbWlucztcclxuXHJcblx0XHRzZWNvbmRzID0gTWF0aC5tYXgoIDAsIE1hdGgubWluKCA4NjQwMCwgcGFyc2VJbnQoIHNlY29uZHMsIDEwICkgfHwgMCApICk7XHJcblx0XHRob3VycyA9IE1hdGguZmxvb3IoIHNlY29uZHMgLyAzNjAwICk7XHJcblx0XHRtaW5zID0gTWF0aC5mbG9vciggKCBzZWNvbmRzICUgMzYwMCApIC8gNjAgKTtcclxuXHJcblx0XHRyZXR1cm4gKCBob3VycyA8IDEwID8gJzAnIDogJycgKSArIGhvdXJzICsgJzonICsgKCBtaW5zIDwgMTAgPyAnMCcgOiAnJyApICsgbWlucztcblx0fVxuXG5cdC8qKlxuXHQgKiBSZXR1cm4gdGhlIGJvdW5kZWQgaW50ZXJ2YWwgbGltaXQgZm9yIG9uZSBXb3JraW5nIFRpbWUgZWRpdG9yLlxuXHQgKlxuXHQgKiBAcGFyYW0ge2pRdWVyeX0gJHdlZWtkYXlzIFdvcmtpbmcgVGltZSB3ZWVrZGF5IHdyYXBwZXIuXG5cdCAqIEByZXR1cm4ge251bWJlcn0gTWF4aW11bSBpbnRlcnZhbHMgcGVyIHdlZWtkYXkuXG5cdCAqL1xuXHRmdW5jdGlvbiBnZXRfbWF4X3dvcmtpbmdfdGltZV9pbnRlcnZhbHMoICR3ZWVrZGF5cyApIHtcblx0XHR2YXIgY29uZmlndXJlZF9saW1pdCA9IHBhcnNlSW50KCAkd2Vla2RheXMuYXR0ciggJ2RhdGEtbWF4LWludGVydmFscycgKSwgMTAgKTtcblx0XHR2YXIgbG9jYWxpemVkX2xpbWl0ID0gcGFyc2VJbnQoIGNmZy5tYXhfd29ya2luZ190aW1lX2ludGVydmFscywgMTAgKTtcblxuXHRcdHJldHVybiBNYXRoLm1heCggMSwgTWF0aC5taW4oIDQ4LCBjb25maWd1cmVkX2xpbWl0IHx8IGxvY2FsaXplZF9saW1pdCB8fCA4ICkgKTtcblx0fVxuXG5cdC8qKlxuXHQgKiBSZWFkIGFsbCB2aXNpYmxlIGludGVydmFsIGNvbnRyb2xzIGZvciBvbmUgd2Vla2RheS5cblx0ICpcblx0ICogQHBhcmFtIHtqUXVlcnl9ICRkYXlfcm93IFdlZWtkYXkgcm93LlxuXHQgKiBAcmV0dXJuIHtPYmplY3RbXX0gQ2Fub25pY2FsIGludGVydmFsIHJlY29yZHMuXG5cdCAqL1xuXHRmdW5jdGlvbiBjb2xsZWN0X3dvcmtpbmdfdGltZV9kYXlfaW50ZXJ2YWxzKCAkZGF5X3JvdyApIHtcblx0XHR2YXIgaW50ZXJ2YWxzID0gW107XG5cblx0XHQkZGF5X3Jvdy5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtaW50ZXJ2YWw9XCIxXCJdJyApLmVhY2goIGZ1bmN0aW9uICgpIHtcblx0XHRcdHZhciAkaW50ZXJ2YWwgPSAkKCB0aGlzICk7XG5cblx0XHRcdGludGVydmFscy5wdXNoKCB7XG5cdFx0XHRcdHN0YXJ0X3NlY29uZDogdGltZV90b19zZWNvbmRzKCAkaW50ZXJ2YWwuZmluZCggJy53cGJjX2FnX3dvcmtpbmdfdGltZV9zdGFydCcgKS52YWwoKSApLFxuXHRcdFx0XHRlbmRfc2Vjb25kOiB0aW1lX3RvX3NlY29uZHMoICRpbnRlcnZhbC5maW5kKCAnLndwYmNfYWdfd29ya2luZ190aW1lX2VuZCcgKS52YWwoKSApXG5cdFx0XHR9ICk7XG5cdFx0fSApO1xuXG5cdFx0cmV0dXJuIGludGVydmFscztcblx0fVxuXG5cdC8qKlxuXHQgKiBSZWJ1aWxkIGR5bmFtaWMgbmFtZXMsIElEcywgYW5kIGxhYmVsIGFzc29jaWF0aW9ucyBhZnRlciBhIHJvdyBtdXRhdGlvbi5cblx0ICpcblx0ICogQHBhcmFtIHtqUXVlcnl9ICRkYXlfcm93IFdlZWtkYXkgcm93LlxuXHQgKiBAcmV0dXJuIHt2b2lkfVxuXHQgKi9cblx0ZnVuY3Rpb24gcmVpbmRleF93b3JraW5nX3RpbWVfZGF5KCAkZGF5X3JvdyApIHtcblx0XHR2YXIgJHdlZWtkYXlzID0gJGRheV9yb3cuY2xvc2VzdCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLXdlZWtkYXlzXScgKTtcblx0XHR2YXIgcHJlZml4ID0gU3RyaW5nKCAkd2Vla2RheXMuYXR0ciggJ2RhdGEtd3BiYy13b3JraW5nLXRpbWUtd2Vla2RheXMnICkgfHwgJycgKTtcblx0XHR2YXIgZGF5ID0gcGFyc2VJbnQoICRkYXlfcm93LmF0dHIoICdkYXRhLXdwYmMtd29ya2luZy10aW1lLWRheScgKSwgMTAgKTtcblxuXHRcdCRkYXlfcm93LmZpbmQoICdbZGF0YS13cGJjLXdvcmtpbmctdGltZS1pbnRlcnZhbD1cIjFcIl0nICkuZWFjaCggZnVuY3Rpb24gKCBpbnRlcnZhbF9pbmRleCApIHtcblx0XHRcdHZhciAkaW50ZXJ2YWwgPSAkKCB0aGlzICk7XG5cdFx0XHR2YXIgc3RhcnRfaWQgPSBwcmVmaXggKyAnX3N0YXJ0XycgKyBkYXkgKyAnXycgKyBpbnRlcnZhbF9pbmRleDtcblx0XHRcdHZhciBlbmRfaWQgPSBwcmVmaXggKyAnX2VuZF8nICsgZGF5ICsgJ18nICsgaW50ZXJ2YWxfaW5kZXg7XG5cdFx0XHR2YXIgJGxhYmVscyA9ICRpbnRlcnZhbC5maW5kKCAnbGFiZWwnICk7XG5cblx0XHRcdCRpbnRlcnZhbC5hdHRyKCAnZGF0YS1pbnRlcnZhbC1pbmRleCcsIGludGVydmFsX2luZGV4ICk7XG5cdFx0XHQkaW50ZXJ2YWwuZmluZCggJy53cGJjX2FnX3dvcmtpbmdfdGltZV9zdGFydCcgKVxuXHRcdFx0XHQuYXR0ciggJ2lkJywgc3RhcnRfaWQgKVxuXHRcdFx0XHQuYXR0ciggJ25hbWUnLCBwcmVmaXggKyAnX3N0YXJ0WycgKyBkYXkgKyAnXVtdJyApO1xuXHRcdFx0JGludGVydmFsLmZpbmQoICcud3BiY19hZ193b3JraW5nX3RpbWVfZW5kJyApXG5cdFx0XHRcdC5hdHRyKCAnaWQnLCBlbmRfaWQgKVxuXHRcdFx0XHQuYXR0ciggJ25hbWUnLCBwcmVmaXggKyAnX2VuZFsnICsgZGF5ICsgJ11bXScgKTtcblx0XHRcdCRsYWJlbHMuZXEoIDAgKS5hdHRyKCAnZm9yJywgc3RhcnRfaWQgKTtcblx0XHRcdCRsYWJlbHMuZXEoIDEgKS5hdHRyKCAnZm9yJywgZW5kX2lkICk7XG5cdFx0fSApO1xuXHR9XG5cblx0LyoqXG5cdCAqIFJlZnJlc2ggb25lIHdlZWtkYXkncyBlbmFibGVkIGNvbnRyb2xzIGFuZCBpbnRlcnZhbC1saW1pdCBzdGF0ZS5cblx0ICpcblx0ICogQHBhcmFtIHtqUXVlcnl9ICRkYXlfcm93IFdlZWtkYXkgcm93LlxuXHQgKiBAcmV0dXJuIHt2b2lkfVxuXHQgKi9cblx0ZnVuY3Rpb24gcmVmcmVzaF93b3JraW5nX3RpbWVfZGF5KCAkZGF5X3JvdyApIHtcblx0XHR2YXIgJHdlZWtkYXlzID0gJGRheV9yb3cuY2xvc2VzdCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLXdlZWtkYXlzXScgKTtcblx0XHR2YXIgJHRvZ2dsZSA9ICRkYXlfcm93LmZpbmQoICdbZGF0YS13cGJjLXdvcmtpbmctdGltZS1kYXktdG9nZ2xlPVwiMVwiXScgKS5maXJzdCgpO1xuXHRcdHZhciAkcmVzb3VyY2VfY3VzdG9tID0gJGRheV9yb3cuY2xvc2VzdCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLXJlc291cmNlLWN1c3RvbT1cIjFcIl0nICk7XG5cdFx0dmFyIGlzX2Jsb2NrX2Rpc2FibGVkID0gJGRheV9yb3cuY2xvc2VzdCggJy53cGJjX2FnX3dvcmtpbmdfdGltZV9ibG9jaycgKS5oYXNDbGFzcyggJ2lzLWRpc2FibGVkJyApXG5cdFx0XHR8fCAoICRyZXNvdXJjZV9jdXN0b20ubGVuZ3RoICYmICEgJHJlc291cmNlX2N1c3RvbS5oYXNDbGFzcyggJ2lzLXZpc2libGUnICkgKTtcblx0XHR2YXIgaXNfZGF5X2VuYWJsZWQgPSAhIGlzX2Jsb2NrX2Rpc2FibGVkICYmICR0b2dnbGUucHJvcCggJ2NoZWNrZWQnICk7XG5cdFx0dmFyIGludGVydmFsX2NvdW50ID0gJGRheV9yb3cuZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLWludGVydmFsPVwiMVwiXScgKS5sZW5ndGg7XG5cdFx0dmFyIG1heF9pbnRlcnZhbHMgPSBnZXRfbWF4X3dvcmtpbmdfdGltZV9pbnRlcnZhbHMoICR3ZWVrZGF5cyApO1xuXG5cdFx0JGRheV9yb3cudG9nZ2xlQ2xhc3MoICdpcy1lbmFibGVkJywgJHRvZ2dsZS5wcm9wKCAnY2hlY2tlZCcgKSApO1xuXHRcdCR0b2dnbGUucHJvcCggJ2Rpc2FibGVkJywgaXNfYmxvY2tfZGlzYWJsZWQgKTtcblx0XHQkZGF5X3Jvdy5maW5kKCAnLndwYmNfYWdfd29ya2luZ190aW1lX3N0YXJ0LCAud3BiY19hZ193b3JraW5nX3RpbWVfZW5kLCBbZGF0YS13cGJjLXJlbW92ZS13b3JraW5nLXRpbWUtaW50ZXJ2YWxdJyApLnByb3AoICdkaXNhYmxlZCcsICEgaXNfZGF5X2VuYWJsZWQgKTtcblx0XHQkZGF5X3Jvdy5maW5kKCAnW2RhdGEtd3BiYy1hZGQtd29ya2luZy10aW1lLWludGVydmFsXScgKS5wcm9wKCAnZGlzYWJsZWQnLCAhIGlzX2RheV9lbmFibGVkIHx8IGludGVydmFsX2NvdW50ID49IG1heF9pbnRlcnZhbHMgKTtcblx0fVxuXG5cdC8qKlxuXHQgKiBGaW5kIGEgbm9uLW92ZXJsYXBwaW5nIG9uZS1ob3VyIGludGVydmFsIHByb3Bvc2FsLlxuXHQgKlxuXHQgKiBAcGFyYW0ge09iamVjdFtdfSBpbnRlcnZhbHMgQ3VycmVudCB3ZWVrZGF5IGludGVydmFscy5cblx0ICogQHJldHVybiB7T2JqZWN0fG51bGx9IFByb3Bvc2VkIGludGVydmFsLCBvciBudWxsIHdoZW4gdGhlIGRheSBoYXMgbm8gZ2FwLlxuXHQgKi9cblx0ZnVuY3Rpb24gZmluZF93b3JraW5nX3RpbWVfaW50ZXJ2YWxfcHJvcG9zYWwoIGludGVydmFscyApIHtcblx0XHR2YXIgc29ydGVkX2ludGVydmFscyA9IGludGVydmFscy5zbGljZSgpLnNvcnQoIGZ1bmN0aW9uICggZmlyc3RfaW50ZXJ2YWwsIHNlY29uZF9pbnRlcnZhbCApIHtcblx0XHRcdHJldHVybiBmaXJzdF9pbnRlcnZhbC5zdGFydF9zZWNvbmQgLSBzZWNvbmRfaW50ZXJ2YWwuc3RhcnRfc2Vjb25kO1xuXHRcdH0gKTtcblx0XHR2YXIgcHJlZmVycmVkX3N0YXJ0ID0gc29ydGVkX2ludGVydmFscy5sZW5ndGggPyBzb3J0ZWRfaW50ZXJ2YWxzWyBzb3J0ZWRfaW50ZXJ2YWxzLmxlbmd0aCAtIDEgXS5lbmRfc2Vjb25kIDogOSAqIDM2MDA7XG5cdFx0dmFyIGNhbmRpZGF0ZXMgPSBbXTtcblx0XHR2YXIgY2FuZGlkYXRlX3N0YXJ0O1xuXG5cdFx0Zm9yICggY2FuZGlkYXRlX3N0YXJ0ID0gMDsgY2FuZGlkYXRlX3N0YXJ0IDw9IDIzICogMzYwMDsgY2FuZGlkYXRlX3N0YXJ0ICs9IDE4MDAgKSB7XG5cdFx0XHRpZiAoIGNhbmRpZGF0ZV9zdGFydCA+PSBwcmVmZXJyZWRfc3RhcnQgKSB7XG5cdFx0XHRcdGNhbmRpZGF0ZXMucHVzaCggY2FuZGlkYXRlX3N0YXJ0ICk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGZvciAoIGNhbmRpZGF0ZV9zdGFydCA9IDA7IGNhbmRpZGF0ZV9zdGFydCA8IHByZWZlcnJlZF9zdGFydCAmJiBjYW5kaWRhdGVfc3RhcnQgPD0gMjMgKiAzNjAwOyBjYW5kaWRhdGVfc3RhcnQgKz0gMTgwMCApIHtcblx0XHRcdGNhbmRpZGF0ZXMucHVzaCggY2FuZGlkYXRlX3N0YXJ0ICk7XG5cdFx0fVxuXG5cdFx0Y2FuZGlkYXRlX3N0YXJ0ID0gbnVsbDtcblx0XHRjYW5kaWRhdGVzLnNvbWUoIGZ1bmN0aW9uICggcHJvcG9zZWRfc3RhcnQgKSB7XG5cdFx0XHR2YXIgcHJvcG9zZWRfZW5kID0gcHJvcG9zZWRfc3RhcnQgKyAzNjAwO1xuXHRcdFx0dmFyIG92ZXJsYXBzID0gc29ydGVkX2ludGVydmFscy5zb21lKCBmdW5jdGlvbiAoIGludGVydmFsICkge1xuXHRcdFx0XHRyZXR1cm4gcHJvcG9zZWRfc3RhcnQgPCBpbnRlcnZhbC5lbmRfc2Vjb25kICYmIHByb3Bvc2VkX2VuZCA+IGludGVydmFsLnN0YXJ0X3NlY29uZDtcblx0XHRcdH0gKTtcblxuXHRcdFx0aWYgKCBwcm9wb3NlZF9lbmQgPD0gODY0MDAgJiYgISBvdmVybGFwcyApIHtcblx0XHRcdFx0Y2FuZGlkYXRlX3N0YXJ0ID0gcHJvcG9zZWRfc3RhcnQ7XG5cdFx0XHRcdHJldHVybiB0cnVlO1xuXHRcdFx0fVxuXHRcdFx0cmV0dXJuIGZhbHNlO1xuXHRcdH0gKTtcblxuXHRcdHJldHVybiBudWxsID09PSBjYW5kaWRhdGVfc3RhcnQgPyBudWxsIDoge1xuXHRcdFx0c3RhcnRfc2Vjb25kOiBjYW5kaWRhdGVfc3RhcnQsXG5cdFx0XHRlbmRfc2Vjb25kOiBjYW5kaWRhdGVfc3RhcnQgKyAzNjAwXG5cdFx0fTtcblx0fVxuXG5cdC8qKlxuXHQgKiBBcHBlbmQgYW4gaW50ZXJ2YWwgYnkgY2xvbmluZyB0aGUgc2VydmVyLXJlbmRlcmVkIGFsbG93LWxpc3RlZCBjb250cm9scy5cblx0ICpcblx0ICogQHBhcmFtIHtqUXVlcnl9ICRkYXlfcm93IFdlZWtkYXkgcm93LlxuXHQgKiBAcGFyYW0ge09iamVjdH0gaW50ZXJ2YWwgQ2Fub25pY2FsIGludGVydmFsIHJlY29yZC5cblx0ICogQHJldHVybiB7alF1ZXJ5fSBBcHBlbmRlZCBpbnRlcnZhbCBub2RlLlxuXHQgKi9cblx0ZnVuY3Rpb24gYXBwZW5kX3dvcmtpbmdfdGltZV9pbnRlcnZhbCggJGRheV9yb3csIGludGVydmFsICkge1xuXHRcdHZhciAkY29udGFpbmVyID0gJGRheV9yb3cuZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLWludGVydmFscz1cIjFcIl0nICkuZmlyc3QoKTtcblx0XHR2YXIgJHByb3RvdHlwZSA9ICRjb250YWluZXIuZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLWludGVydmFsPVwiMVwiXScgKS5maXJzdCgpO1xuXHRcdHZhciAkaW50ZXJ2YWwgPSAkcHJvdG90eXBlLmNsb25lKCBmYWxzZSwgZmFsc2UgKTtcblxuXHRcdCRpbnRlcnZhbC5maW5kKCAnLndwYmNfYWdfd29ya2luZ190aW1lX3N0YXJ0JyApLnZhbCggc2Vjb25kc190b190aW1lKCBpbnRlcnZhbC5zdGFydF9zZWNvbmQgKSApO1xuXHRcdCRpbnRlcnZhbC5maW5kKCAnLndwYmNfYWdfd29ya2luZ190aW1lX2VuZCcgKS52YWwoIHNlY29uZHNfdG9fdGltZSggaW50ZXJ2YWwuZW5kX3NlY29uZCApICk7XG5cdFx0JGNvbnRhaW5lci5hcHBlbmQoICRpbnRlcnZhbCApO1xuXHRcdHJlaW5kZXhfd29ya2luZ190aW1lX2RheSggJGRheV9yb3cgKTtcblxuXHRcdHJldHVybiAkaW50ZXJ2YWw7XG5cdH1cblxuXHQvKipcblx0ICogQWRkIHRoZSBuZXh0IGF2YWlsYWJsZSBvbmUtaG91ciBpbnRlcnZhbCB0byBhIHdlZWtkYXkuXG5cdCAqXG5cdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGJ1dHRvbiBBZGQtaW50ZXJ2YWwgYnV0dG9uLlxuXHQgKiBAcmV0dXJuIHt2b2lkfVxuXHQgKi9cblx0ZnVuY3Rpb24gYWRkX3dvcmtpbmdfdGltZV9pbnRlcnZhbCggYnV0dG9uICkge1xuXHRcdHZhciAkZGF5X3JvdyA9ICQoIGJ1dHRvbiApLmNsb3Nlc3QoICdbZGF0YS13cGJjLXdvcmtpbmctdGltZS1kYXldJyApO1xuXHRcdHZhciAkd2Vla2RheXMgPSAkZGF5X3Jvdy5jbG9zZXN0KCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtd2Vla2RheXNdJyApO1xuXHRcdHZhciBpbnRlcnZhbHMgPSBjb2xsZWN0X3dvcmtpbmdfdGltZV9kYXlfaW50ZXJ2YWxzKCAkZGF5X3JvdyApO1xuXHRcdHZhciBtYXhfaW50ZXJ2YWxzID0gZ2V0X21heF93b3JraW5nX3RpbWVfaW50ZXJ2YWxzKCAkd2Vla2RheXMgKTtcblx0XHR2YXIgcHJvcG9zYWw7XG5cdFx0dmFyICRpbnRlcnZhbDtcblxuXHRcdGlmICggaW50ZXJ2YWxzLmxlbmd0aCA+PSBtYXhfaW50ZXJ2YWxzICkge1xuXHRcdFx0c2hvd19tZXNzYWdlKCAoIGNmZy5pMThuICYmIGNmZy5pMThuLmludGVydmFsX2xpbWl0ICkgfHwgJ05vIGFkZGl0aW9uYWwgb25lLWhvdXIgaW50ZXJ2YWwgaXMgYXZhaWxhYmxlIGZvciB0aGlzIHdlZWtkYXkuJywgJ2Vycm9yJywgNjAwMCApO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblxuXHRcdHByb3Bvc2FsID0gZmluZF93b3JraW5nX3RpbWVfaW50ZXJ2YWxfcHJvcG9zYWwoIGludGVydmFscyApO1xuXHRcdGlmICggISBwcm9wb3NhbCApIHtcblx0XHRcdHNob3dfbWVzc2FnZSggKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5pbnRlcnZhbF9saW1pdCApIHx8ICdObyBhZGRpdGlvbmFsIG9uZS1ob3VyIGludGVydmFsIGlzIGF2YWlsYWJsZSBmb3IgdGhpcyB3ZWVrZGF5LicsICdlcnJvcicsIDYwMDAgKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cblx0XHQkaW50ZXJ2YWwgPSBhcHBlbmRfd29ya2luZ190aW1lX2ludGVydmFsKCAkZGF5X3JvdywgcHJvcG9zYWwgKTtcblx0XHQkZGF5X3Jvdy5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtZGF5LXRvZ2dsZT1cIjFcIl0nICkucHJvcCggJ2NoZWNrZWQnLCB0cnVlICk7XG5cdFx0cmVmcmVzaF93b3JraW5nX3RpbWVfZGF5KCAkZGF5X3JvdyApO1xuXHRcdCRpbnRlcnZhbC5maW5kKCAnLndwYmNfYWdfd29ya2luZ190aW1lX3N0YXJ0JyApLnRyaWdnZXIoICdmb2N1cycgKTtcblx0XHRzY2hlZHVsZV9wcmV2aWV3X3JlZnJlc2goKTtcblx0fVxuXG5cdC8qKlxuXHQgKiBSZW1vdmUgb25lIHdlZWtkYXkgaW50ZXJ2YWwsIGNsb3NpbmcgdGhlIHdlZWtkYXkgd2hlbiBpdCBpcyB0aGUgbGFzdCBvbmUuXG5cdCAqXG5cdCAqIEtlZXBpbmcgb25lIGRpc2FibGVkIGludGVydmFsIGluIHRoZSBET00gcHJlc2VydmVzIGFuIGFsbG93LWxpc3RlZCBjb250cm9sXG5cdCAqIHByb3RvdHlwZSBmb3IgcmVvcGVuaW5nIHRoZSBkYXkgb3IgYWRkaW5nIGEgbGF0ZXIgaW50ZXJ2YWwuXG5cdCAqXG5cdCAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IGJ1dHRvbiBSZW1vdmUtaW50ZXJ2YWwgYnV0dG9uLlxuXHQgKiBAcmV0dXJuIHt2b2lkfVxuXHQgKi9cblx0ZnVuY3Rpb24gcmVtb3ZlX3dvcmtpbmdfdGltZV9pbnRlcnZhbCggYnV0dG9uICkge1xuXHRcdHZhciAkYnV0dG9uID0gJCggYnV0dG9uICk7XG5cdFx0dmFyICRkYXlfcm93ID0gJGJ1dHRvbi5jbG9zZXN0KCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtZGF5XScgKTtcblx0XHR2YXIgJGludGVydmFscyA9ICRkYXlfcm93LmZpbmQoICdbZGF0YS13cGJjLXdvcmtpbmctdGltZS1pbnRlcnZhbD1cIjFcIl0nICk7XG5cdFx0dmFyICRmb2N1c190YXJnZXQ7XG5cblx0XHRpZiAoICRpbnRlcnZhbHMubGVuZ3RoID4gMSApIHtcblx0XHRcdCRidXR0b24uY2xvc2VzdCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLWludGVydmFsPVwiMVwiXScgKS5yZW1vdmUoKTtcblx0XHRcdCRmb2N1c190YXJnZXQgPSAkZGF5X3Jvdy5maW5kKCAnW2RhdGEtd3BiYy1hZGQtd29ya2luZy10aW1lLWludGVydmFsPVwiMVwiXScgKS5maXJzdCgpO1xuXHRcdH0gZWxzZSB7XG5cdFx0XHQkZGF5X3Jvdy5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtZGF5LXRvZ2dsZT1cIjFcIl0nICkucHJvcCggJ2NoZWNrZWQnLCBmYWxzZSApO1xuXHRcdFx0JGZvY3VzX3RhcmdldCA9ICRkYXlfcm93LmZpbmQoICdbZGF0YS13cGJjLXdvcmtpbmctdGltZS1kYXktdG9nZ2xlPVwiMVwiXScgKS5maXJzdCgpO1xuXHRcdH1cblxuXHRcdHJlaW5kZXhfd29ya2luZ190aW1lX2RheSggJGRheV9yb3cgKTtcblx0XHRyZWZyZXNoX3dvcmtpbmdfdGltZV9kYXkoICRkYXlfcm93ICk7XG5cdFx0JGZvY3VzX3RhcmdldC50cmlnZ2VyKCAnZm9jdXMnICk7XG5cdFx0c2NoZWR1bGVfcHJldmlld19yZWZyZXNoKCk7XG5cdH1cblxyXG5cdGZ1bmN0aW9uIGNvbGxlY3Rfd29ya2luZ190aW1lX3dlZWtkYXlzKCBwcmVmaXggKSB7XG5cdFx0dmFyICRmb3JtID0gZ2V0X2Zvcm0oKTtcblx0XHR2YXIgd2Vla2RheXMgPSB7fTtcblxuXHRcdCRmb3JtLmZpbmQoICdbZGF0YS13cGJjLXdvcmtpbmctdGltZS13ZWVrZGF5cz1cIicgKyBwcmVmaXggKyAnXCJdIC53cGJjX2FnX3dvcmtpbmdfdGltZV9yb3cnICkuZWFjaCggZnVuY3Rpb24gKCkge1xuXHRcdFx0dmFyICRyb3cgPSAkKCB0aGlzICk7XG5cdFx0XHR2YXIgZGF5ID0gcGFyc2VJbnQoICRyb3cuYXR0ciggJ2RhdGEtd3BiYy13b3JraW5nLXRpbWUtZGF5JyApLCAxMCApO1xuXG5cdFx0XHR3ZWVrZGF5c1sgZGF5IF0gPSBbXTtcblx0XHRcdGlmICggISAkcm93LmZpbmQoICdbZGF0YS13cGJjLXdvcmtpbmctdGltZS1kYXktdG9nZ2xlPVwiMVwiXScgKS5wcm9wKCAnY2hlY2tlZCcgKSApIHtcblx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0fVxuXG5cdFx0XHR3ZWVrZGF5c1sgZGF5IF0gPSBjb2xsZWN0X3dvcmtpbmdfdGltZV9kYXlfaW50ZXJ2YWxzKCAkcm93ICk7XG5cdFx0fSApO1xuXHJcblx0XHRyZXR1cm4gd2Vla2RheXM7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzZXRfd29ya2luZ190aW1lX3dlZWtkYXlzKCBwcmVmaXgsIHdlZWtkYXlzICkge1xuXHRcdHZhciAkd3JhcCA9IGdldF9mb3JtKCkuZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLXdlZWtkYXlzPVwiJyArIHByZWZpeCArICdcIl0nICk7XG5cblx0XHQkd3JhcC5maW5kKCAnLndwYmNfYWdfd29ya2luZ190aW1lX3JvdycgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XG5cdFx0XHR2YXIgJHJvdyA9ICQoIHRoaXMgKTtcblx0XHRcdHZhciBkYXkgPSBwYXJzZUludCggJHJvdy5hdHRyKCAnZGF0YS13cGJjLXdvcmtpbmctdGltZS1kYXknICksIDEwICk7XG5cdFx0XHR2YXIgaW50ZXJ2YWxzID0gd2Vla2RheXMgJiYgQXJyYXkuaXNBcnJheSggd2Vla2RheXNbIGRheSBdICkgPyB3ZWVrZGF5c1sgZGF5IF0gOiBbXTtcclxuXHRcdFx0dmFyIGRpc3BsYXlfaW50ZXJ2YWxzID0gaW50ZXJ2YWxzLmxlbmd0aCA/IGludGVydmFscyA6IFsgeyBzdGFydF9zZWNvbmQ6IDMyNDAwLCBlbmRfc2Vjb25kOiA2NDgwMCB9IF07XG5cdFx0XHR2YXIgJGNvbnRhaW5lciA9ICRyb3cuZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLWludGVydmFscz1cIjFcIl0nICkuZmlyc3QoKTtcblx0XHRcdHZhciAkcHJvdG90eXBlID0gJGNvbnRhaW5lci5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtaW50ZXJ2YWw9XCIxXCJdJyApLmZpcnN0KCkuY2xvbmUoIGZhbHNlLCBmYWxzZSApO1xuXG5cdFx0XHQkY29udGFpbmVyLmVtcHR5KCkuYXBwZW5kKCAkcHJvdG90eXBlICk7XG5cdFx0XHQkcHJvdG90eXBlLmZpbmQoICcud3BiY19hZ193b3JraW5nX3RpbWVfc3RhcnQnICkudmFsKCBzZWNvbmRzX3RvX3RpbWUoIGRpc3BsYXlfaW50ZXJ2YWxzWzBdLnN0YXJ0X3NlY29uZCApICk7XG5cdFx0XHQkcHJvdG90eXBlLmZpbmQoICcud3BiY19hZ193b3JraW5nX3RpbWVfZW5kJyApLnZhbCggc2Vjb25kc190b190aW1lKCBkaXNwbGF5X2ludGVydmFsc1swXS5lbmRfc2Vjb25kICkgKTtcblx0XHRcdGRpc3BsYXlfaW50ZXJ2YWxzLnNsaWNlKCAxICkuZm9yRWFjaCggZnVuY3Rpb24gKCBpbnRlcnZhbCApIHtcblx0XHRcdFx0YXBwZW5kX3dvcmtpbmdfdGltZV9pbnRlcnZhbCggJHJvdywgaW50ZXJ2YWwgKTtcblx0XHRcdH0gKTtcblx0XHRcdCRyb3cuZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLWRheS10b2dnbGU9XCIxXCJdJyApLnByb3AoICdjaGVja2VkJywgaW50ZXJ2YWxzLmxlbmd0aCA+IDAgKTtcblx0XHRcdHJlaW5kZXhfd29ya2luZ190aW1lX2RheSggJHJvdyApO1xuXHRcdH0gKTtcblx0fVxuXHJcblx0ZnVuY3Rpb24gcmVmcmVzaF93b3JraW5nX3RpbWVfcGFuZWxzKCkge1xuXHRcdHZhciBpc19lbmFibGVkID0gZ2V0X2Zvcm0oKS5maW5kKCAnaW5wdXRbbmFtZT1cImJvb2tpbmdfd29ya2luZ190aW1lX2VuYWJsZWRcIl0nICkucHJvcCggJ2NoZWNrZWQnICk7XG5cdFx0dmFyIG1vZGUgPSBnZXRfZm9ybSgpLmZpbmQoICdpbnB1dFtuYW1lPVwiYm9va2luZ193b3JraW5nX3RpbWVfcmVzb3VyY2VfbW9kZVwiXTpjaGVja2VkJyApLnZhbCgpIHx8ICdpbmhlcml0Jztcblx0XHR2YXIgJHJlc291cmNlX2N1c3RvbSA9IGdldF9mb3JtKCkuZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLXJlc291cmNlLWN1c3RvbV0nICk7XG5cblx0XHQkcmVzb3VyY2VfY3VzdG9tLnRvZ2dsZUNsYXNzKCAnaXMtdmlzaWJsZScsIG1vZGUgPT09ICdjdXN0b20nICk7XG5cblx0XHRnZXRfZm9ybSgpXG5cdFx0XHQuZmluZCggJy53cGJjX2FnX3dvcmtpbmdfdGltZV9ibG9jaycgKVxuXHRcdFx0LnRvZ2dsZUNsYXNzKCAnaXMtZGlzYWJsZWQnLCAhIGlzX2VuYWJsZWQgKTtcblxuXHRcdGdldF9mb3JtKCkuZmluZCggJy53cGJjX2FnX3dvcmtpbmdfdGltZV9ibG9jaycgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XG5cdFx0XHQkKCB0aGlzICkuZmluZCggJ2lucHV0LCBzZWxlY3QsIGJ1dHRvbicgKS5wcm9wKCAnZGlzYWJsZWQnLCAhIGlzX2VuYWJsZWQgKTtcblx0XHR9ICk7XG5cdFx0Z2V0X2Zvcm0oKS5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtZGF5XScgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XG5cdFx0XHRyZWZyZXNoX3dvcmtpbmdfdGltZV9kYXkoICQoIHRoaXMgKSApO1xuXHRcdH0gKTtcblx0fVxuXHJcblx0ZnVuY3Rpb24gZ2V0X3dvcmtpbmdfdGltZV9zZXR0aW5nc19mcm9tX2Zvcm0oKSB7XHJcblx0XHR2YXIgJGZvcm0gPSBnZXRfZm9ybSgpO1xyXG5cdFx0dmFyIHJlc291cmNlSWQgPSBwYXJzZUludCggJGZvcm0uZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLXJlc291cmNlLWlkXScgKS52YWwoKSwgMTAgKSB8fCBwYXJzZUludCggJCggJyN3cGJjX2FnX3Jlc291cmNlX2lkJyApLnZhbCgpLCAxMCApIHx8IDA7XHJcblx0XHR2YXIgd29ya2luZ1RpbWUgPSAkLmV4dGVuZCggdHJ1ZSwge30sIGNmZy5zZXR0aW5ncyAmJiBjZmcuc2V0dGluZ3Mud29ya2luZ190aW1lID8gY2ZnLnNldHRpbmdzLndvcmtpbmdfdGltZSA6ICggY2ZnLmRlZmF1bHRfc2V0dGluZ3MgJiYgY2ZnLmRlZmF1bHRfc2V0dGluZ3Mud29ya2luZ190aW1lID8gY2ZnLmRlZmF1bHRfc2V0dGluZ3Mud29ya2luZ190aW1lIDoge30gKSApO1xyXG5cclxuXHRcdGlmICggISB3b3JraW5nVGltZS5kZWZhdWx0ICkge1xyXG5cdFx0XHR3b3JraW5nVGltZS5kZWZhdWx0ID0ge307XHJcblx0XHR9XHJcblx0XHRpZiAoICEgd29ya2luZ1RpbWUucmVzb3VyY2VzICkge1xyXG5cdFx0XHR3b3JraW5nVGltZS5yZXNvdXJjZXMgPSB7fTtcclxuXHRcdH1cclxuXHJcblx0XHR3b3JraW5nVGltZS5lbmFibGVkID0gJGZvcm0uZmluZCggJ2lucHV0W25hbWU9XCJib29raW5nX3dvcmtpbmdfdGltZV9lbmFibGVkXCJdJyApLnByb3AoICdjaGVja2VkJyApID8gJ09uJyA6ICdPZmYnO1xyXG5cdFx0d29ya2luZ1RpbWUuZGVmYXVsdC53ZWVrZGF5cyA9IGNvbGxlY3Rfd29ya2luZ190aW1lX3dlZWtkYXlzKCAnYm9va2luZ193b3JraW5nX3RpbWVfZGVmYXVsdCcgKTtcclxuXHJcblx0XHRpZiAoIHJlc291cmNlSWQgPiAwICkge1xyXG5cdFx0XHR3b3JraW5nVGltZS5yZXNvdXJjZXNbIHJlc291cmNlSWQgXSA9IHtcclxuXHRcdFx0XHRtb2RlOiAkZm9ybS5maW5kKCAnaW5wdXRbbmFtZT1cImJvb2tpbmdfd29ya2luZ190aW1lX3Jlc291cmNlX21vZGVcIl06Y2hlY2tlZCcgKS52YWwoKSB8fCAnaW5oZXJpdCcsXHJcblx0XHRcdFx0d2Vla2RheXM6IGNvbGxlY3Rfd29ya2luZ190aW1lX3dlZWtkYXlzKCAnYm9va2luZ193b3JraW5nX3RpbWVfcmVzb3VyY2UnIClcclxuXHRcdFx0fTtcclxuXHRcdH1cclxuXHJcblx0XHRyZXR1cm4gd29ya2luZ1RpbWU7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBhcHBseV93b3JraW5nX3RpbWVfc2V0dGluZ3NfdG9fZm9ybSggd29ya2luZ1RpbWUsIHJlc291cmNlSWQgKSB7XHJcblx0XHR2YXIgcmVzb3VyY2VTZXR0aW5ncztcclxuXHJcblx0XHR3b3JraW5nVGltZSA9IHdvcmtpbmdUaW1lIHx8IHt9O1xyXG5cdFx0cmVzb3VyY2VJZCA9IHBhcnNlSW50KCByZXNvdXJjZUlkLCAxMCApIHx8IHBhcnNlSW50KCAkKCAnI3dwYmNfYWdfcmVzb3VyY2VfaWQnICkudmFsKCksIDEwICkgfHwgMDtcclxuXHRcdHJlc291cmNlU2V0dGluZ3MgPSB3b3JraW5nVGltZS5yZXNvdXJjZXMgJiYgd29ya2luZ1RpbWUucmVzb3VyY2VzWyByZXNvdXJjZUlkIF0gPyB3b3JraW5nVGltZS5yZXNvdXJjZXNbIHJlc291cmNlSWQgXSA6IHtcclxuXHRcdFx0bW9kZTogJ2luaGVyaXQnLFxyXG5cdFx0XHR3ZWVrZGF5czogd29ya2luZ1RpbWUuZGVmYXVsdCAmJiB3b3JraW5nVGltZS5kZWZhdWx0LndlZWtkYXlzID8gd29ya2luZ1RpbWUuZGVmYXVsdC53ZWVrZGF5cyA6IHt9XHJcblx0XHR9O1xyXG5cclxuXHRcdGdldF9mb3JtKCkuZmluZCggJ2lucHV0W25hbWU9XCJib29raW5nX3dvcmtpbmdfdGltZV9lbmFibGVkXCJdJyApLnByb3AoICdjaGVja2VkJywgd29ya2luZ1RpbWUuZW5hYmxlZCA9PT0gJ09uJyApO1xyXG5cdFx0Z2V0X2Zvcm0oKS5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtcmVzb3VyY2UtaWRdJyApLnZhbCggcmVzb3VyY2VJZCApO1xyXG5cdFx0c2V0X3dvcmtpbmdfdGltZV93ZWVrZGF5cyggJ2Jvb2tpbmdfd29ya2luZ190aW1lX2RlZmF1bHQnLCB3b3JraW5nVGltZS5kZWZhdWx0ICYmIHdvcmtpbmdUaW1lLmRlZmF1bHQud2Vla2RheXMgPyB3b3JraW5nVGltZS5kZWZhdWx0LndlZWtkYXlzIDoge30gKTtcclxuXHRcdGdldF9mb3JtKCkuZmluZCggJ2lucHV0W25hbWU9XCJib29raW5nX3dvcmtpbmdfdGltZV9yZXNvdXJjZV9tb2RlXCJdW3ZhbHVlPVwiJyArICggcmVzb3VyY2VTZXR0aW5ncy5tb2RlIHx8ICdpbmhlcml0JyApICsgJ1wiXScgKS5wcm9wKCAnY2hlY2tlZCcsIHRydWUgKTtcclxuXHRcdHNldF93b3JraW5nX3RpbWVfd2Vla2RheXMoICdib29raW5nX3dvcmtpbmdfdGltZV9yZXNvdXJjZScsIHJlc291cmNlU2V0dGluZ3Mud2Vla2RheXMgfHwgKCB3b3JraW5nVGltZS5kZWZhdWx0ID8gd29ya2luZ1RpbWUuZGVmYXVsdC53ZWVrZGF5cyA6IHt9ICkgKTtcclxuXHRcdHJlZnJlc2hfd29ya2luZ190aW1lX3BhbmVscygpO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gYXBwZW5kX3dvcmtpbmdfdGltZV9wYXlsb2FkKCBwYXlsb2FkICkge1xuXHRcdHZhciAkZm9ybSA9IGdldF9mb3JtKCk7XHJcblx0XHR2YXIgZGVmYXVsdERheXMgPSBbXTtcclxuXHRcdHZhciByZXNvdXJjZURheXMgPSBbXTtcclxuXHRcdHZhciBkZWZhdWx0U3RhcnQgPSB7fTtcclxuXHRcdHZhciBkZWZhdWx0RW5kID0ge307XHJcblx0XHR2YXIgcmVzb3VyY2VTdGFydCA9IHt9O1xyXG5cdFx0dmFyIHJlc291cmNlRW5kID0ge307XHJcblxyXG5cdFx0JGZvcm0uZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLXdlZWtkYXlzPVwiYm9va2luZ193b3JraW5nX3RpbWVfZGVmYXVsdFwiXSAud3BiY19hZ193b3JraW5nX3RpbWVfcm93JyApLmVhY2goIGZ1bmN0aW9uICgpIHtcblx0XHRcdHZhciAkcm93ID0gJCggdGhpcyApO1xuXHRcdFx0dmFyIGRheSA9IHBhcnNlSW50KCAkcm93LmF0dHIoICdkYXRhLXdwYmMtd29ya2luZy10aW1lLWRheScgKSwgMTAgKTtcblxuXHRcdFx0ZGVmYXVsdFN0YXJ0WyBkYXkgXSA9IFtdO1xuXHRcdFx0ZGVmYXVsdEVuZFsgZGF5IF0gPSBbXTtcblx0XHRcdCRyb3cuZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLWludGVydmFsPVwiMVwiXScgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XG5cdFx0XHRcdGRlZmF1bHRTdGFydFsgZGF5IF0ucHVzaCggJCggdGhpcyApLmZpbmQoICcud3BiY19hZ193b3JraW5nX3RpbWVfc3RhcnQnICkudmFsKCkgfHwgJzA5OjAwJyApO1xuXHRcdFx0XHRkZWZhdWx0RW5kWyBkYXkgXS5wdXNoKCAkKCB0aGlzICkuZmluZCggJy53cGJjX2FnX3dvcmtpbmdfdGltZV9lbmQnICkudmFsKCkgfHwgJzE4OjAwJyApO1xuXHRcdFx0fSApO1xuXHRcdFx0aWYgKCAkcm93LmZpbmQoICdbZGF0YS13cGJjLXdvcmtpbmctdGltZS1kYXktdG9nZ2xlPVwiMVwiXScgKS5wcm9wKCAnY2hlY2tlZCcgKSApIHtcblx0XHRcdFx0ZGVmYXVsdERheXMucHVzaCggZGF5ICk7XG5cdFx0XHR9XG5cdFx0fSApO1xuXHJcblx0XHQkZm9ybS5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtd2Vla2RheXM9XCJib29raW5nX3dvcmtpbmdfdGltZV9yZXNvdXJjZVwiXSAud3BiY19hZ193b3JraW5nX3RpbWVfcm93JyApLmVhY2goIGZ1bmN0aW9uICgpIHtcblx0XHRcdHZhciAkcm93ID0gJCggdGhpcyApO1xuXHRcdFx0dmFyIGRheSA9IHBhcnNlSW50KCAkcm93LmF0dHIoICdkYXRhLXdwYmMtd29ya2luZy10aW1lLWRheScgKSwgMTAgKTtcblxuXHRcdFx0cmVzb3VyY2VTdGFydFsgZGF5IF0gPSBbXTtcblx0XHRcdHJlc291cmNlRW5kWyBkYXkgXSA9IFtdO1xuXHRcdFx0JHJvdy5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtaW50ZXJ2YWw9XCIxXCJdJyApLmVhY2goIGZ1bmN0aW9uICgpIHtcblx0XHRcdFx0cmVzb3VyY2VTdGFydFsgZGF5IF0ucHVzaCggJCggdGhpcyApLmZpbmQoICcud3BiY19hZ193b3JraW5nX3RpbWVfc3RhcnQnICkudmFsKCkgfHwgJzA5OjAwJyApO1xuXHRcdFx0XHRyZXNvdXJjZUVuZFsgZGF5IF0ucHVzaCggJCggdGhpcyApLmZpbmQoICcud3BiY19hZ193b3JraW5nX3RpbWVfZW5kJyApLnZhbCgpIHx8ICcxODowMCcgKTtcblx0XHRcdH0gKTtcblx0XHRcdGlmICggJHJvdy5maW5kKCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtZGF5LXRvZ2dsZT1cIjFcIl0nICkucHJvcCggJ2NoZWNrZWQnICkgKSB7XG5cdFx0XHRcdHJlc291cmNlRGF5cy5wdXNoKCBkYXkgKTtcblx0XHRcdH1cclxuXHRcdH0gKTtcclxuXHJcblx0XHRwYXlsb2FkLmJvb2tpbmdfd29ya2luZ190aW1lX2VuYWJsZWQgPSAkZm9ybS5maW5kKCAnaW5wdXRbbmFtZT1cImJvb2tpbmdfd29ya2luZ190aW1lX2VuYWJsZWRcIl0nICkucHJvcCggJ2NoZWNrZWQnICkgPyAnT24nIDogJyc7XHJcblx0XHRwYXlsb2FkLmJvb2tpbmdfd29ya2luZ190aW1lX3Jlc291cmNlX2lkID0gJGZvcm0uZmluZCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLXJlc291cmNlLWlkXScgKS52YWwoKSB8fCAkKCAnI3dwYmNfYWdfcmVzb3VyY2VfaWQnICkudmFsKCkgfHwgJyc7XHJcblx0XHRwYXlsb2FkLmJvb2tpbmdfd29ya2luZ190aW1lX3Jlc291cmNlX21vZGUgPSAkZm9ybS5maW5kKCAnaW5wdXRbbmFtZT1cImJvb2tpbmdfd29ya2luZ190aW1lX3Jlc291cmNlX21vZGVcIl06Y2hlY2tlZCcgKS52YWwoKSB8fCAnaW5oZXJpdCc7XHJcblx0XHRwYXlsb2FkLmJvb2tpbmdfd29ya2luZ190aW1lX2RlZmF1bHRfZGF5cyA9IGRlZmF1bHREYXlzO1xyXG5cdFx0cGF5bG9hZC5ib29raW5nX3dvcmtpbmdfdGltZV9kZWZhdWx0X3N0YXJ0ID0gZGVmYXVsdFN0YXJ0O1xyXG5cdFx0cGF5bG9hZC5ib29raW5nX3dvcmtpbmdfdGltZV9kZWZhdWx0X2VuZCA9IGRlZmF1bHRFbmQ7XHJcblx0XHRwYXlsb2FkLmJvb2tpbmdfd29ya2luZ190aW1lX3Jlc291cmNlX2RheXMgPSByZXNvdXJjZURheXM7XHJcblx0XHRwYXlsb2FkLmJvb2tpbmdfd29ya2luZ190aW1lX3Jlc291cmNlX3N0YXJ0ID0gcmVzb3VyY2VTdGFydDtcclxuXHRcdHBheWxvYWQuYm9va2luZ193b3JraW5nX3RpbWVfcmVzb3VyY2VfZW5kID0gcmVzb3VyY2VFbmQ7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiB1cGRhdGVfd3BiY19wcmV2aWV3X3BhcmFtcyggc2V0dGluZ3MgKSB7XHJcblx0XHRpZiAoICEgdy5fd3BiYyB8fCB0eXBlb2Ygdy5fd3BiYy5zZXRfb3RoZXJfcGFyYW0gIT09ICdmdW5jdGlvbicgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHR3Ll93cGJjLnNldF9vdGhlcl9wYXJhbSggJ2F2YWlsYWJpbGl0eV9fd2Vla19kYXlzX3VuYXZhaWxhYmxlJywgc2V0dGluZ3Mud2Vla2RheXMuY29uY2F0KCBbIDk5OSBdICkgKTtcclxuXHRcdHcuX3dwYmMuc2V0X290aGVyX3BhcmFtKCAnYXZhaWxhYmlsaXR5X19hdmFpbGFibGVfZnJvbV90b2RheScsIGlzX2F2YWlsYWJsZV9saW1pdF9hdmFpbGFibGUoKSA/ICggc2V0dGluZ3MuYm9va2luZ19hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheSB8fCAnJyApIDogJycgKTtcclxuXHRcdHcuX3dwYmMuc2V0X290aGVyX3BhcmFtKCAnYXZhaWxhYmlsaXR5X191bmF2YWlsYWJsZV9mcm9tX3RvZGF5Jywgc2V0dGluZ3MuYm9va2luZ191bmF2YWlsYWJsZV9kYXlzX251bV9mcm9tX3RvZGF5IHx8ICcwJyApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gdXBkYXRlX2J1ZmZlcl9wcmV2aWV3X25vdGUoIHNldHRpbmdzICkge1xyXG5cdFx0dmFyICRub3RlcyA9ICQoICdbZGF0YS13cGJjLWFnLWNhbGVuZGFyLW5vdGVzPVwiMVwiXScgKS5maXJzdCgpO1xyXG5cdFx0dmFyICRjYWxlbmRhciA9ICQoICdbZGF0YS13cGJjLWFnLWNhbGVuZGFyLXBhbmVsPVwiMVwiXScgKS5maXJzdCgpO1xyXG5cdFx0dmFyICRub3RlID0gJG5vdGVzLmZpbmQoICcud3BiY19hZ19idWZmZXJfcHJldmlld19ub3RlJyApO1xyXG5cdFx0dmFyIHR5cGUgPSBzZXR0aW5ncy5ib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX2luX291dCB8fCAnJztcclxuXHRcdHZhciBiZWZvcmVfdGV4dCA9ICcnO1xyXG5cdFx0dmFyIGFmdGVyX3RleHQgPSAnJztcclxuXHRcdHZhciBtZXNzYWdlID0gJyc7XHJcblxyXG5cdFx0aWYgKCAhICRub3Rlcy5sZW5ndGggfHwgISAkY2FsZW5kYXIubGVuZ3RoICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCAhICRub3RlLmxlbmd0aCApIHtcclxuXHRcdFx0JG5vdGUgPSAkKCAnPGRpdiBjbGFzcz1cIndwYmNfYWdfYnVmZmVyX3ByZXZpZXdfbm90ZVwiIGFyaWEtbGl2ZT1cInBvbGl0ZVwiPjwvZGl2PicgKTtcclxuXHRcdFx0JG5vdGVzLmFwcGVuZCggJG5vdGUgKTtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoICEgaXNfYnVmZmVyX2F2YWlsYWJsZSgpICkge1xyXG5cdFx0XHQkY2FsZW5kYXIucmVtb3ZlQ2xhc3MoICd3cGJjX2FnX3ByZXZpZXdfYnVmZmVyX2FjdGl2ZScgKTtcclxuXHRcdFx0JG5vdGUucHJvcCggJ2hpZGRlbicsIHRydWUgKTtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRjYWxlbmRhci50b2dnbGVDbGFzcyggJ3dwYmNfYWdfcHJldmlld19idWZmZXJfYWN0aXZlJywgISEgdHlwZSApO1xyXG5cclxuXHRcdGlmICggdHlwZSA9PT0gJ20nICkge1xyXG5cdFx0XHRiZWZvcmVfdGV4dCA9IGdldF9vcHRpb25fdGV4dCggJ1tuYW1lPVwiYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9taW51dGVzX2luXCJdJyApIHx8ICctJztcclxuXHRcdFx0YWZ0ZXJfdGV4dCA9IGdldF9vcHRpb25fdGV4dCggJ1tuYW1lPVwiYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9taW51dGVzX291dFwiXScgKSB8fCAnLSc7XHJcblx0XHR9IGVsc2UgaWYgKCB0eXBlID09PSAnZCcgKSB7XHJcblx0XHRcdGJlZm9yZV90ZXh0ID0gZ2V0X29wdGlvbl90ZXh0KCAnW25hbWU9XCJib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX2RheXNfaW5cIl0nICkgfHwgJy0nO1xyXG5cdFx0XHRhZnRlcl90ZXh0ID0gZ2V0X29wdGlvbl90ZXh0KCAnW25hbWU9XCJib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX2RheXNfb3V0XCJdJyApIHx8ICctJztcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIHR5cGUgKSB7XHJcblx0XHRcdG1lc3NhZ2UgPSAnPHN0cm9uZz4nICsgKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5idWZmZXJfcHJldmlldyA/IGNmZy5pMThuLmJ1ZmZlcl9wcmV2aWV3IDogJ0J1ZmZlciBwcmV2aWV3JyApICsgJzo8L3N0cm9uZz4gJyArXHJcblx0XHRcdFx0KCBjZmcuaTE4biAmJiBjZmcuaTE4bi5iZWZvcmVfYm9va2luZyA/IGNmZy5pMThuLmJlZm9yZV9ib29raW5nIDogJ0JlZm9yZSBib29raW5nJyApICsgJyAnICsgYmVmb3JlX3RleHQgK1xyXG5cdFx0XHRcdCcgLyAnICsgKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5hZnRlcl9ib29raW5nID8gY2ZnLmkxOG4uYWZ0ZXJfYm9va2luZyA6ICdBZnRlciBib29raW5nJyApICsgJyAnICsgYWZ0ZXJfdGV4dDtcclxuXHRcdFx0aWYgKCAkbm90ZS5odG1sKCkgIT09IG1lc3NhZ2UgKSB7XHJcblx0XHRcdFx0JG5vdGUuaHRtbCggbWVzc2FnZSApO1xyXG5cdFx0XHR9XHJcblx0XHRcdGlmICggJG5vdGUucHJvcCggJ2hpZGRlbicgKSApIHtcclxuXHRcdFx0XHQkbm90ZS5wcm9wKCAnaGlkZGVuJywgZmFsc2UgKTtcclxuXHRcdFx0fVxyXG5cdFx0fSBlbHNlIHtcclxuXHRcdFx0bWVzc2FnZSA9IGNmZy5pMThuICYmIGNmZy5pMThuLm5vX2J1ZmZlciA/IGNmZy5pMThuLm5vX2J1ZmZlciA6ICdObyBib29raW5nIGJ1ZmZlciBpcyBzZWxlY3RlZC4nO1xyXG5cdFx0XHRpZiAoICRub3RlLnRleHQoKSAhPT0gbWVzc2FnZSApIHtcclxuXHRcdFx0XHQkbm90ZS50ZXh0KCBtZXNzYWdlICk7XHJcblx0XHRcdH1cclxuXHRcdFx0aWYgKCAhICRub3RlLnByb3AoICdoaWRkZW4nICkgKSB7XHJcblx0XHRcdFx0JG5vdGUucHJvcCggJ2hpZGRlbicsIHRydWUgKTtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gYXBwbHlfYnVmZmVyX2RheXNfcHJldmlldyggc2V0dGluZ3MgKSB7XHJcblx0XHR2YXIgJGNhbGVuZGFyID0gJCggJ1tkYXRhLXdwYmMtYWctY2FsZW5kYXItcGFuZWw9XCIxXCJdJyApO1xyXG5cdFx0dmFyIGJlZm9yZV9kYXlzID0gZ2V0X2RheXNfdmFsdWUoIHNldHRpbmdzLmJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfZGF5c19pbiApO1xyXG5cdFx0dmFyIGFmdGVyX2RheXMgPSBnZXRfZGF5c192YWx1ZSggc2V0dGluZ3MuYm9va2luZ191bmF2YWlsYWJsZV9leHRyYV9kYXlzX291dCApO1xyXG5cdFx0dmFyIGRhdGVfY2VsbHMgPSB7fTtcclxuXHRcdHZhciBib29rZWRfZGF0ZXMgPSBbXTtcclxuXHJcblx0XHRpZiAoICEgaXNfYnVmZmVyX2F2YWlsYWJsZSgpICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCBzZXR0aW5ncy5ib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX2luX291dCAhPT0gJ2QnIHx8ICggISBiZWZvcmVfZGF5cyAmJiAhIGFmdGVyX2RheXMgKSApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRjYWxlbmRhci5maW5kKCAnLmRhdGVwaWNrLWRheXMtY2VsbCcgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHZhciAkY2VsbCA9ICQoIHRoaXMgKTtcclxuXHRcdFx0dmFyIHNxbF9kYXRlID0gZ2V0X3NxbF9kYXRlX2Zyb21fY2VsbCggdGhpcyApO1xyXG5cdFx0XHR2YXIgY2VsbF9kYXRlO1xyXG5cclxuXHRcdFx0aWYgKCAhIHNxbF9kYXRlICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0ZGF0ZV9jZWxsc1sgc3FsX2RhdGUgXSA9ICRjZWxsO1xyXG5cclxuXHRcdFx0aWYgKCAkY2VsbC5oYXNDbGFzcyggJ2RhdGVfYXBwcm92ZWQnICkgfHwgJGNlbGwuaGFzQ2xhc3MoICdkYXRlMmFwcHJvdmUnICkgKSB7XHJcblx0XHRcdFx0Y2VsbF9kYXRlID0gZGF0ZV9mcm9tX3NxbCggc3FsX2RhdGUgKTtcclxuXHRcdFx0XHRpZiAoIGNlbGxfZGF0ZSApIHtcclxuXHRcdFx0XHRcdGJvb2tlZF9kYXRlcy5wdXNoKCBjZWxsX2RhdGUgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdH1cclxuXHRcdH0gKTtcclxuXHJcblx0XHQkLmVhY2goIGJvb2tlZF9kYXRlcywgZnVuY3Rpb24gKCBpbmRleCwgYm9va2VkX2RhdGUgKSB7XHJcblx0XHRcdHZhciBvZmZzZXQ7XHJcblx0XHRcdHZhciB0YXJnZXRfc3FsX2RhdGU7XHJcblx0XHRcdHZhciAkdGFyZ2V0X2NlbGw7XHJcblxyXG5cdFx0XHRmb3IgKCBvZmZzZXQgPSBiZWZvcmVfZGF5cyAqIC0xOyBvZmZzZXQgPCAwOyBvZmZzZXQrKyApIHtcclxuXHRcdFx0XHR0YXJnZXRfc3FsX2RhdGUgPSBkYXRlX3RvX3NxbCggYWRkX2RheXMoIGJvb2tlZF9kYXRlLCBvZmZzZXQgKSApO1xyXG5cdFx0XHRcdCR0YXJnZXRfY2VsbCA9IGRhdGVfY2VsbHNbIHRhcmdldF9zcWxfZGF0ZSBdO1xyXG5cdFx0XHRcdGlmICggJHRhcmdldF9jZWxsICYmICEgJHRhcmdldF9jZWxsLmhhc0NsYXNzKCAnZGF0ZV9hcHByb3ZlZCcgKSAmJiAhICR0YXJnZXRfY2VsbC5oYXNDbGFzcyggJ2RhdGUyYXBwcm92ZScgKSApIHtcclxuXHRcdFx0XHRcdHJlbWVtYmVyX3ByZXZpZXdfb3JpZ2luKCAkdGFyZ2V0X2NlbGwgKTtcclxuXHRcdFx0XHRcdCR0YXJnZXRfY2VsbC5hZGRDbGFzcyggJ2RhdGVfdXNlcl91bmF2YWlsYWJsZSB3cGJjX2FnX3ByZXZpZXdfdW5hdmFpbGFibGUgd3BiY19hZ19wcmV2aWV3X2J1ZmZlcl91bmF2YWlsYWJsZSBidWZmZXJfdW5hdmFpbGFibGUnICk7XHJcblx0XHRcdFx0XHQkdGFyZ2V0X2NlbGwuYXR0ciggJ2RhdGEtd3BiYy1hZy1wcmV2aWV3LXJlYXNvbicsICd3cGJjX2FnX3ByZXZpZXdfYnVmZmVyX3VuYXZhaWxhYmxlJyApO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0Zm9yICggb2Zmc2V0ID0gMTsgb2Zmc2V0IDw9IGFmdGVyX2RheXM7IG9mZnNldCsrICkge1xyXG5cdFx0XHRcdHRhcmdldF9zcWxfZGF0ZSA9IGRhdGVfdG9fc3FsKCBhZGRfZGF5cyggYm9va2VkX2RhdGUsIG9mZnNldCApICk7XHJcblx0XHRcdFx0JHRhcmdldF9jZWxsID0gZGF0ZV9jZWxsc1sgdGFyZ2V0X3NxbF9kYXRlIF07XHJcblx0XHRcdFx0aWYgKCAkdGFyZ2V0X2NlbGwgJiYgISAkdGFyZ2V0X2NlbGwuaGFzQ2xhc3MoICdkYXRlX2FwcHJvdmVkJyApICYmICEgJHRhcmdldF9jZWxsLmhhc0NsYXNzKCAnZGF0ZTJhcHByb3ZlJyApICkge1xyXG5cdFx0XHRcdFx0cmVtZW1iZXJfcHJldmlld19vcmlnaW4oICR0YXJnZXRfY2VsbCApO1xyXG5cdFx0XHRcdFx0JHRhcmdldF9jZWxsLmFkZENsYXNzKCAnZGF0ZV91c2VyX3VuYXZhaWxhYmxlIHdwYmNfYWdfcHJldmlld191bmF2YWlsYWJsZSB3cGJjX2FnX3ByZXZpZXdfYnVmZmVyX3VuYXZhaWxhYmxlIGJ1ZmZlcl91bmF2YWlsYWJsZScgKTtcclxuXHRcdFx0XHRcdCR0YXJnZXRfY2VsbC5hdHRyKCAnZGF0YS13cGJjLWFnLXByZXZpZXctcmVhc29uJywgJ3dwYmNfYWdfcHJldmlld19idWZmZXJfdW5hdmFpbGFibGUnICk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9XHJcblx0XHR9ICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiByZW1lbWJlcl9wcmV2aWV3X29yaWdpbiggJGNlbGwgKSB7XHJcblx0XHRpZiAoIHR5cGVvZiAkY2VsbC5hdHRyKCAnZGF0YS13cGJjLWFnLW9yaWdpbmFsLWRhdGUtdXNlci11bmF2YWlsYWJsZScgKSA9PT0gJ3VuZGVmaW5lZCcgKSB7XHJcblx0XHRcdCRjZWxsLmF0dHIoICdkYXRhLXdwYmMtYWctb3JpZ2luYWwtZGF0ZS11c2VyLXVuYXZhaWxhYmxlJywgJGNlbGwuaGFzQ2xhc3MoICdkYXRlX3VzZXJfdW5hdmFpbGFibGUnICkgPyAnMScgOiAnMCcgKTtcclxuXHRcdH1cclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGNsZWFyX3ByZXZpZXdfY2VsbCggJGNlbGwgKSB7XHJcblx0XHR2YXIgaGFkX2RhdGVfdXNlcl91bmF2YWlsYWJsZSA9ICRjZWxsLmF0dHIoICdkYXRhLXdwYmMtYWctb3JpZ2luYWwtZGF0ZS11c2VyLXVuYXZhaWxhYmxlJyApID09PSAnMSc7XHJcblxyXG5cdFx0JGNlbGwucmVtb3ZlQ2xhc3MoIHByZXZpZXdfdW5hdmFpbGFibGVfY2xhc3NlcyApO1xyXG5cdFx0JGNlbGwucmVtb3ZlQXR0ciggJ2RhdGEtd3BiYy1hZy1wcmV2aWV3LXJlYXNvbicgKTtcclxuXHRcdCRjZWxsLnJlbW92ZUF0dHIoICdkYXRhLXdwYmMtYWctb3JpZ2luYWwtZGF0ZS11c2VyLXVuYXZhaWxhYmxlJyApO1xyXG5cclxuXHRcdGlmICggISBoYWRfZGF0ZV91c2VyX3VuYXZhaWxhYmxlICkge1xyXG5cdFx0XHQkY2VsbC5yZW1vdmVDbGFzcyggJ2RhdGVfdXNlcl91bmF2YWlsYWJsZScgKTtcclxuXHRcdH1cclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGFwcGx5X2NhbGVuZGFyX3ByZXZpZXcoKSB7XHJcblx0XHR2YXIgc2V0dGluZ3MgPSBjb2xsZWN0X3NldHRpbmdzKCk7XHJcblx0XHR2YXIgdG9kYXlfZGF0ZSA9IGdldF9yZWFsX3RvZGF5X2RhdGUoKTtcclxuXHRcdHZhciBhdmFpbGFibGVfbGltaXQgPSBpc19hdmFpbGFibGVfbGltaXRfYXZhaWxhYmxlKCkgPyBwYXJzZUludCggc2V0dGluZ3MuYm9va2luZ19hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheSB8fCAnMCcsIDEwICkgOiAwO1xyXG5cdFx0dmFyICRjYWxlbmRhciA9ICQoICdbZGF0YS13cGJjLWFnLWNhbGVuZGFyLXBhbmVsPVwiMVwiXScgKTtcclxuXHJcblx0XHR1cGRhdGVfd3BiY19wcmV2aWV3X3BhcmFtcyggc2V0dGluZ3MgKTtcclxuXHRcdHVwZGF0ZV9idWZmZXJfcHJldmlld19ub3RlKCBzZXR0aW5ncyApO1xyXG5cclxuXHRcdCRjYWxlbmRhci5maW5kKCAnLmRhdGVwaWNrLWRheXMtY2VsbCcgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHZhciBjZWxsID0gdGhpcztcclxuXHRcdFx0dmFyICRjZWxsID0gJCggY2VsbCApO1xyXG5cdFx0XHR2YXIgc3FsX2RhdGUgPSBnZXRfc3FsX2RhdGVfZnJvbV9jZWxsKCBjZWxsICk7XHJcblx0XHRcdHZhciBjZWxsX2RhdGUgPSBkYXRlX2Zyb21fc3FsKCBzcWxfZGF0ZSApO1xyXG5cdFx0XHR2YXIgbWFrZV91bmF2YWlsYWJsZSA9IGZhbHNlO1xyXG5cdFx0XHR2YXIgcmVhc29uX2NsYXNzID0gJyc7XHJcblx0XHRcdHZhciBwcmV2aW91c19yZWFzb24gPSAkY2VsbC5hdHRyKCAnZGF0YS13cGJjLWFnLXByZXZpZXctcmVhc29uJyApIHx8ICcnO1xyXG5cdFx0XHR2YXIgaGFkX2dlbmVyYWxfcHJldmlldyA9ICEhIHByZXZpb3VzX3JlYXNvbiB8fCAkY2VsbC5oYXNDbGFzcyggJ3dwYmNfYWdfcHJldmlld191bmF2YWlsYWJsZScgKSB8fCAkY2VsbC5oYXNDbGFzcyggJ3dlZWtkYXlfdW5hdmFpbGFibGUnICkgfHwgJGNlbGwuaGFzQ2xhc3MoICdmcm9tX3RvZGF5X3VuYXZhaWxhYmxlJyApIHx8ICRjZWxsLmhhc0NsYXNzKCAnbGltaXRfYXZhaWxhYmxlX2Zyb21fdG9kYXknICkgfHwgJGNlbGwuaGFzQ2xhc3MoICdidWZmZXJfdW5hdmFpbGFibGUnICk7XHJcblxyXG5cdFx0XHRpZiAoICEgY2VsbF9kYXRlICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0aWYgKCBzZXR0aW5ncy53ZWVrZGF5cy5pbmRleE9mKCBjZWxsX2RhdGUuZ2V0RGF5KCkgKSA+IC0xICkge1xyXG5cdFx0XHRcdG1ha2VfdW5hdmFpbGFibGUgPSB0cnVlO1xyXG5cdFx0XHRcdHJlYXNvbl9jbGFzcyA9ICd3cGJjX2FnX3ByZXZpZXdfd2Vla2RheV91bmF2YWlsYWJsZSc7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGlmICggdW5hdmFpbGFibGVfZnJvbV90b2RheV9hcHBsaWVzKCBjZWxsX2RhdGUsIHRvZGF5X2RhdGUsIHNldHRpbmdzLmJvb2tpbmdfdW5hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheSApICkge1xyXG5cdFx0XHRcdG1ha2VfdW5hdmFpbGFibGUgPSB0cnVlO1xyXG5cdFx0XHRcdHJlYXNvbl9jbGFzcyA9ICd3cGJjX2FnX3ByZXZpZXdfZnJvbV90b2RheV91bmF2YWlsYWJsZSc7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGlmICggYXZhaWxhYmxlX2xpbWl0ID4gMCAmJiBkYXlzX2JldHdlZW4oIGNlbGxfZGF0ZSwgdG9kYXlfZGF0ZSApID49IGF2YWlsYWJsZV9saW1pdCApIHtcclxuXHRcdFx0XHRtYWtlX3VuYXZhaWxhYmxlID0gdHJ1ZTtcclxuXHRcdFx0XHRyZWFzb25fY2xhc3MgPSAnd3BiY19hZ19wcmV2aWV3X2xpbWl0X2F2YWlsYWJsZV9mcm9tX3RvZGF5JztcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0aWYgKCBtYWtlX3VuYXZhaWxhYmxlICkge1xyXG5cdFx0XHRcdGlmICggcHJldmlvdXNfcmVhc29uICE9PSByZWFzb25fY2xhc3MgKSB7XHJcblx0XHRcdFx0XHRpZiAoIGhhZF9nZW5lcmFsX3ByZXZpZXcgKSB7XHJcblx0XHRcdFx0XHRcdGNsZWFyX3ByZXZpZXdfY2VsbCggJGNlbGwgKTtcclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHRcdHJlbWVtYmVyX3ByZXZpZXdfb3JpZ2luKCAkY2VsbCApO1xyXG5cdFx0XHRcdFx0JGNlbGwuYWRkQ2xhc3MoICdkYXRlX3VzZXJfdW5hdmFpbGFibGUgd3BiY19hZ19wcmV2aWV3X3VuYXZhaWxhYmxlICcgKyByZWFzb25fY2xhc3MgKTtcclxuXHRcdFx0XHRcdCRjZWxsLmF0dHIoICdkYXRhLXdwYmMtYWctcHJldmlldy1yZWFzb24nLCByZWFzb25fY2xhc3MgKTtcclxuXHRcdFx0XHR9XHJcblx0XHRcdH0gZWxzZSBpZiAoIGhhZF9nZW5lcmFsX3ByZXZpZXcgKSB7XHJcblx0XHRcdFx0Y2xlYXJfcHJldmlld19jZWxsKCAkY2VsbCApO1xyXG5cdFx0XHR9XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0YXBwbHlfYnVmZmVyX2RheXNfcHJldmlldyggc2V0dGluZ3MgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHF1ZXVlX3ByZXZpZXdfcmVmcmVzaCgpIHtcclxuXHRcdGlmICggcHJldmlld19mcmFtZSApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggdy5yZXF1ZXN0QW5pbWF0aW9uRnJhbWUgKSB7XHJcblx0XHRcdHByZXZpZXdfZnJhbWUgPSB3LnJlcXVlc3RBbmltYXRpb25GcmFtZSggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdHByZXZpZXdfZnJhbWUgPSAwO1xyXG5cdFx0XHRcdGFwcGx5X2NhbGVuZGFyX3ByZXZpZXcoKTtcclxuXHRcdFx0fSApO1xyXG5cdFx0fSBlbHNlIHtcclxuXHRcdFx0cHJldmlld19mcmFtZSA9IHcuc2V0VGltZW91dCggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdHByZXZpZXdfZnJhbWUgPSAwO1xyXG5cdFx0XHRcdGFwcGx5X2NhbGVuZGFyX3ByZXZpZXcoKTtcclxuXHRcdFx0fSwgMCApO1xyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc2NoZWR1bGVfcHJldmlld19yZWZyZXNoKCBkZWxheSApIHtcclxuXHRcdGNsZWFyVGltZW91dCggcHJldmlld190aW1lciApO1xyXG5cdFx0ZGVsYXkgPSBwYXJzZUludCggZGVsYXksIDEwICkgfHwgMDtcclxuXHJcblx0XHRpZiAoIGRlbGF5ID4gMCApIHtcclxuXHRcdFx0cHJldmlld190aW1lciA9IHNldFRpbWVvdXQoIHF1ZXVlX3ByZXZpZXdfcmVmcmVzaCwgZGVsYXkgKTtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdHF1ZXVlX3ByZXZpZXdfcmVmcmVzaCgpO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gdXBkYXRlX2hpbnRzKCBoaW50cyApIHtcclxuXHRcdGlmICggISBoaW50cyApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggdHlwZW9mIGhpbnRzLmJvb2tpbmdfdW5hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheV9faGludCAhPT0gJ3VuZGVmaW5lZCcgKSB7XHJcblx0XHRcdCQoICdbZGF0YS13cGJjLWFnLWhpbnQ9XCJib29raW5nX3VuYXZhaWxhYmxlX2RheXNfbnVtX2Zyb21fdG9kYXlcIl0nICkuaHRtbChcclxuXHRcdFx0XHQnPHNwYW4gY2xhc3M9XCJ3cGJjX2FnX2hpbnRfdW5hdmFpbGFibGVcIj4nICsgJCggJ1tkYXRhLXdwYmMtYWctaGludD1cImJvb2tpbmdfdW5hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheVwiXSAud3BiY19hZ19oaW50X3VuYXZhaWxhYmxlJyApLmZpcnN0KCkudGV4dCgpICsgJzwvc3Bhbj4nICtcclxuXHRcdFx0XHRoaW50cy5ib29raW5nX3VuYXZhaWxhYmxlX2RheXNfbnVtX2Zyb21fdG9kYXlfX2hpbnRcclxuXHRcdFx0KTtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIHR5cGVvZiBoaW50cy5ib29raW5nX2F2YWlsYWJsZV9kYXlzX251bV9mcm9tX3RvZGF5X19oaW50ICE9PSAndW5kZWZpbmVkJyApIHtcclxuXHRcdFx0JCggJ1tkYXRhLXdwYmMtYWctaGludD1cImJvb2tpbmdfYXZhaWxhYmxlX2RheXNfbnVtX2Zyb21fdG9kYXlcIl0nICkuaHRtbChcclxuXHRcdFx0XHQnPHNwYW4gY2xhc3M9XCJ3cGJjX2FnX2hpbnRfYXZhaWxhYmxlXCI+JyArICQoICdbZGF0YS13cGJjLWFnLWhpbnQ9XCJib29raW5nX2F2YWlsYWJsZV9kYXlzX251bV9mcm9tX3RvZGF5XCJdIC53cGJjX2FnX2hpbnRfYXZhaWxhYmxlJyApLmZpcnN0KCkudGV4dCgpICsgJzwvc3Bhbj4nICtcclxuXHRcdFx0XHRoaW50cy5ib29raW5nX2F2YWlsYWJsZV9kYXlzX251bV9mcm9tX3RvZGF5X19oaW50XHJcblx0XHRcdCk7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzaG93X21lc3NhZ2UoIG1lc3NhZ2UsIHR5cGUsIGR1cmF0aW9uICkge1xyXG5cdFx0aWYgKCB0eXBlb2Ygdy53cGJjX2FkbWluX3Nob3dfbWVzc2FnZSA9PT0gJ2Z1bmN0aW9uJyApIHtcclxuXHRcdFx0dy53cGJjX2FkbWluX3Nob3dfbWVzc2FnZSggbWVzc2FnZSwgdHlwZSB8fCAnaW5mbycsIGR1cmF0aW9uIHx8IDIwMDAsIGZhbHNlICk7XHJcblx0XHR9IGVsc2Uge1xyXG5cdFx0XHR3LmFsZXJ0KCBtZXNzYWdlICk7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzZXRfYnVzeSggJGJ1dHRvbiwgYnVzeSApIHtcclxuXHRcdHZhciBidXN5X3RleHQ7XHJcblxyXG5cdFx0aWYgKCAhICRidXR0b24gfHwgISAkYnV0dG9uLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggYnVzeSApIHtcclxuXHRcdFx0aWYgKCAhICRidXR0b24uZGF0YSggJ3dwYmMtYWctb3JpZ2luYWwtaHRtbCcgKSApIHtcclxuXHRcdFx0XHQkYnV0dG9uLmRhdGEoICd3cGJjLWFnLW9yaWdpbmFsLWh0bWwnLCAkYnV0dG9uLmh0bWwoKSApO1xyXG5cdFx0XHR9XHJcblx0XHRcdGJ1c3lfdGV4dCA9ICRidXR0b24uZGF0YSggJ3dwYmMtdS1idXN5LXRleHQnICkgfHwgKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5zYXZpbmcgKSB8fCAnU2F2aW5nLi4uJztcclxuXHRcdFx0JGJ1dHRvbi5hZGRDbGFzcyggJ3dwYmNfYWdfaXNfc2F2aW5nJyApLmF0dHIoICdhcmlhLWJ1c3knLCAndHJ1ZScgKS5odG1sKCAnPGkgY2xhc3M9XCJtZW51X2ljb24gaWNvbi0xeCB3cGJjX2ljbl9yb3RhdGVfcmlnaHQgd3BiY19zcGluXCI+PC9pPjxzcGFuIGNsYXNzPVwiaW4tYnV0dG9uLXRleHRcIj4mbmJzcDsmbmJzcDsnICsgYnVzeV90ZXh0ICsgJzwvc3Bhbj4nICk7XHJcblx0XHR9IGVsc2Uge1xyXG5cdFx0XHQkYnV0dG9uLnJlbW92ZUNsYXNzKCAnd3BiY19hZ19pc19zYXZpbmcnICkucmVtb3ZlQXR0ciggJ2FyaWEtYnVzeScgKTtcclxuXHRcdFx0aWYgKCAkYnV0dG9uLmRhdGEoICd3cGJjLWFnLW9yaWdpbmFsLWh0bWwnICkgKSB7XHJcblx0XHRcdFx0JGJ1dHRvbi5odG1sKCAkYnV0dG9uLmRhdGEoICd3cGJjLWFnLW9yaWdpbmFsLWh0bWwnICkgKTtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gcmVwbGFjZV9jYWxlbmRhcl9wYW5lbCggaHRtbCApIHtcclxuXHRcdHZhciAkaG9sZGVyID0gJCggJzxkaXYgLz4nICkuYXBwZW5kKCAkLnBhcnNlSFRNTCggaHRtbCwgZG9jdW1lbnQsIHRydWUgKSApO1xyXG5cdFx0dmFyICRuZXdfcGFuZWwgPSAkaG9sZGVyLmZpbmQoICdbZGF0YS13cGJjLWFnLWNhbGVuZGFyLXBhbmVsPVwiMVwiXScgKS5maXJzdCgpO1xyXG5cdFx0dmFyICRvbGRfcGFuZWwgPSAkKCAnW2RhdGEtd3BiYy1hZy1jYWxlbmRhci1wYW5lbD1cIjFcIl0nICkuZmlyc3QoKTtcclxuXHRcdHZhciAkc2NyaXB0cztcclxuXHJcblx0XHRpZiAoICEgJG5ld19wYW5lbC5sZW5ndGggfHwgISAkb2xkX3BhbmVsLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRzY3JpcHRzID0gJG5ld19wYW5lbC5maW5kKCAnc2NyaXB0JyApLnJlbW92ZSgpO1xyXG5cdFx0JG9sZF9wYW5lbC5yZXBsYWNlV2l0aCggJG5ld19wYW5lbCApO1xyXG5cclxuXHRcdCRzY3JpcHRzLmVhY2goIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0dmFyIGNvZGUgPSB0aGlzLnRleHQgfHwgdGhpcy50ZXh0Q29udGVudCB8fCB0aGlzLmlubmVySFRNTCB8fCAnJztcclxuXHRcdFx0dmFyIHNyYyA9IHRoaXMuc3JjIHx8ICcnO1xyXG5cclxuXHRcdFx0aWYgKCBzcmMgKSB7XHJcblx0XHRcdFx0JC5hamF4KCB7XHJcblx0XHRcdFx0XHR1cmw6IHNyYyxcclxuXHRcdFx0XHRcdGRhdGFUeXBlOiAnc2NyaXB0JyxcclxuXHRcdFx0XHRcdGNhY2hlOiB0cnVlXHJcblx0XHRcdFx0fSApO1xyXG5cdFx0XHR9IGVsc2UgaWYgKCBjb2RlICkge1xyXG5cdFx0XHRcdCQuZ2xvYmFsRXZhbCggY29kZSApO1xyXG5cdFx0XHR9XHJcblx0XHR9ICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzZXRfY2FsZW5kYXJfbG9hZGluZyggaXNfbG9hZGluZyApIHtcclxuXHRcdHZhciAkY2FsZW5kYXIgPSAkKCAnW2RhdGEtd3BiYy1hZy1jYWxlbmRhci1wYW5lbD1cIjFcIl0nICkuZmlyc3QoKTtcclxuXHRcdHZhciBsb2FkaW5nX3RleHQgPSBjZmcuaTE4biAmJiBjZmcuaTE4bi5sb2FkaW5nID8gY2ZnLmkxOG4ubG9hZGluZyA6ICdMb2FkaW5nJztcclxuXHRcdHZhciAkbG9hZGluZztcclxuXHJcblx0XHRpZiAoICEgJGNhbGVuZGFyLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggaXNfbG9hZGluZyApIHtcclxuXHRcdFx0JGxvYWRpbmcgPSAkY2FsZW5kYXIuZmluZCggJy53cGJjX2NhbGVuZGFyX2xvYWRpbmcnICkuZmlyc3QoKTtcclxuXHRcdFx0aWYgKCAhICRsb2FkaW5nLmxlbmd0aCApIHtcclxuXHRcdFx0XHQkbG9hZGluZyA9ICQoXHJcblx0XHRcdFx0XHQnPGRpdiBjbGFzcz1cIndwYmNfY2FsZW5kYXJfbG9hZGluZyB3cGJjX2FnX2NhbGVuZGFyX2xvYWRpbmdcIj4nICtcclxuXHRcdFx0XHRcdFx0JzxzcGFuIGNsYXNzPVwid3BiY19pY25fYXV0b3JlbmV3IHdwYmNfc3BpblwiPjwvc3Bhbj4mbmJzcDsmbmJzcDsnICtcclxuXHRcdFx0XHRcdFx0JzxzcGFuPjwvc3Bhbj4nICtcclxuXHRcdFx0XHRcdCc8L2Rpdj4nXHJcblx0XHRcdFx0KTtcclxuXHRcdFx0XHQkbG9hZGluZy5maW5kKCAnc3BhbicgKS5sYXN0KCkudGV4dCggbG9hZGluZ190ZXh0ICsgJy4uLicgKTtcclxuXHRcdFx0XHQkY2FsZW5kYXIuYXBwZW5kKCAkbG9hZGluZyApO1xyXG5cdFx0XHR9XHJcblx0XHRcdCRjYWxlbmRhci5hZGRDbGFzcyggJ2lzLWxvYWRpbmcnICkuYXR0ciggJ2FyaWEtYnVzeScsICd0cnVlJyApO1xyXG5cdFx0fSBlbHNlIHtcclxuXHRcdFx0JGNhbGVuZGFyLnJlbW92ZUNsYXNzKCAnaXMtbG9hZGluZycgKS5yZW1vdmVBdHRyKCAnYXJpYS1idXN5JyApO1xyXG5cdFx0XHQkY2FsZW5kYXIuZmluZCggJy53cGJjX2NhbGVuZGFyX2xvYWRpbmcnICkucmVtb3ZlKCk7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfcHJldmlld19wYXlsb2FkKCkge1xyXG5cdFx0cmV0dXJuIHtcclxuXHRcdFx0YWN0aW9uOiBjZmcucHJldmlld19hY3Rpb24gfHwgJ1dQQkNfQUpYX0FWQUlMQUJJTElUWV9HRU5FUkFMX1BSRVZJRVcnLFxyXG5cdFx0XHRub25jZTogY2ZnLm5vbmNlIHx8ICcnLFxyXG5cdFx0XHRyZXNvdXJjZV9pZDogJCggJyN3cGJjX2FnX3Jlc291cmNlX2lkJyApLnZhbCgpIHx8ICcnLFxyXG5cdFx0XHRtb250aHNfY291bnQ6ICQoICcjd3BiY19hZ19tb250aHNfY291bnQnICkudmFsKCkgfHwgJydcclxuXHRcdH07XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBsb2FkX2NhbGVuZGFyX3ByZXZpZXcoKSB7XHJcblx0XHR2YXIgJGNhbGVuZGFyID0gJCggJ1tkYXRhLXdwYmMtYWctY2FsZW5kYXItcGFuZWw9XCIxXCJdJyApLmZpcnN0KCk7XHJcblx0XHR2YXIgY3VycmVudF9wcmV2aWV3X2FqYXg7XHJcblxyXG5cdFx0aWYgKCAhIGNmZy5hamF4X3VybCApIHtcclxuXHRcdFx0c2hvd19tZXNzYWdlKCAoIGNmZy5pMThuICYmIGNmZy5pMThuLnByZXZpZXdfZmFpbGVkICkgfHwgJ1VuYWJsZSB0byByZWZyZXNoIGNhbGVuZGFyIHByZXZpZXcuJywgJ2Vycm9yJywgMTAwMDAgKTtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggcHJldmlld19hamF4ICYmIHByZXZpZXdfYWpheC5yZWFkeVN0YXRlICE9PSA0ICkge1xyXG5cdFx0XHRwcmV2aWV3X2FqYXguYWJvcnQoKTtcclxuXHRcdH1cclxuXHJcblx0XHRzZXRfY2FsZW5kYXJfbG9hZGluZyggdHJ1ZSApO1xyXG5cclxuXHRcdGN1cnJlbnRfcHJldmlld19hamF4ID0gJC5hamF4KCB7XHJcblx0XHRcdHVybDogY2ZnLmFqYXhfdXJsLFxyXG5cdFx0XHRtZXRob2Q6ICdQT1NUJyxcclxuXHRcdFx0ZGF0YVR5cGU6ICdqc29uJyxcclxuXHRcdFx0ZGF0YTogZ2V0X3ByZXZpZXdfcGF5bG9hZCgpXHJcblx0XHR9ICk7XHJcblx0XHRwcmV2aWV3X2FqYXggPSBjdXJyZW50X3ByZXZpZXdfYWpheDtcclxuXHJcblx0XHRjdXJyZW50X3ByZXZpZXdfYWpheC5kb25lKCBmdW5jdGlvbiAoIHJlc3BvbnNlICkge1xyXG5cdFx0XHRpZiAoICEgcmVzcG9uc2UgfHwgISByZXNwb25zZS5zdWNjZXNzIHx8ICEgcmVzcG9uc2UuZGF0YSB8fCAhIHJlc3BvbnNlLmRhdGEuaHRtbCApIHtcclxuXHRcdFx0XHRzaG93X21lc3NhZ2UoICggcmVzcG9uc2UgJiYgcmVzcG9uc2UuZGF0YSAmJiByZXNwb25zZS5kYXRhLm1lc3NhZ2UgKSB8fCAoIGNmZy5pMThuICYmIGNmZy5pMThuLnByZXZpZXdfZmFpbGVkICkgfHwgJ1VuYWJsZSB0byByZWZyZXNoIGNhbGVuZGFyIHByZXZpZXcuJywgJ2Vycm9yJywgMTAwMDAgKTtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdHJlcGxhY2VfY2FsZW5kYXJfcGFuZWwoIHJlc3BvbnNlLmRhdGEuaHRtbCApO1xyXG5cdFx0XHQkKCAnW2RhdGEtd3BiYy1hZy1wYWdlPVwiMVwiXScgKS5hdHRyKCAnZGF0YS13cGJjLWFnLXJlc291cmNlLWlkJywgcmVzcG9uc2UuZGF0YS5yZXNvdXJjZV9pZCB8fCAnJyApO1xyXG5cdFx0XHRvYnNlcnZlX2NhbGVuZGFyX2NoYW5nZXMoKTtcclxuXHRcdFx0c2NoZWR1bGVfcHJldmlld19yZWZyZXNoKCk7XHJcblx0XHRcdHNldFRpbWVvdXQoIHNjaGVkdWxlX3ByZXZpZXdfcmVmcmVzaCwgNjAwICk7XHJcblx0XHR9ICkuZmFpbCggZnVuY3Rpb24gKCBqcV94aHIsIHRleHRfc3RhdHVzICkge1xyXG5cdFx0XHRpZiAoIHRleHRfc3RhdHVzICE9PSAnYWJvcnQnICkge1xyXG5cdFx0XHRcdHNob3dfbWVzc2FnZSggKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5wcmV2aWV3X2ZhaWxlZCApIHx8ICdVbmFibGUgdG8gcmVmcmVzaCBjYWxlbmRhciBwcmV2aWV3LicsICdlcnJvcicsIDEwMDAwICk7XHJcblx0XHRcdH1cclxuXHRcdH0gKS5hbHdheXMoIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0aWYgKCBwcmV2aWV3X2FqYXggPT09IGN1cnJlbnRfcHJldmlld19hamF4ICkge1xyXG5cdFx0XHRcdHNldF9jYWxlbmRhcl9sb2FkaW5nKCBmYWxzZSApO1xyXG5cdFx0XHR9XHJcblx0XHR9ICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzYXZlX3NldHRpbmdzKCBidXR0b24gKSB7XHJcblx0XHR2YXIgJGJ1dHRvbiA9ICQoIGJ1dHRvbiApO1xyXG5cdFx0dmFyIHNldHRpbmdzID0gY29sbGVjdF9zZXR0aW5ncygpO1xyXG5cdFx0dmFyIHBheWxvYWQgPSAkLmV4dGVuZCgge30sIHNldHRpbmdzLCB7XHJcblx0XHRcdGFjdGlvbjogY2ZnLmFjdGlvbiB8fCAnV1BCQ19BSlhfQVZBSUxBQklMSVRZX0dFTkVSQUxfU0FWRScsXHJcblx0XHRcdG5vbmNlOiBjZmcubm9uY2UgfHwgJycsXHJcblx0XHRcdGJvb2tpbmdfdW5hdmFpbGFibGVfZGF5czogc2V0dGluZ3Mud2Vla2RheXNcclxuXHRcdH0gKTtcclxuXHJcblx0XHRhcHBlbmRfd29ya2luZ190aW1lX3BheWxvYWQoIHBheWxvYWQgKTtcclxuXHJcblx0XHRpZiAoICEgY2ZnLmFqYXhfdXJsICkge1xyXG5cdFx0XHRzaG93X21lc3NhZ2UoICggY2ZnLmkxOG4gJiYgY2ZnLmkxOG4uc2F2ZV9mYWlsZWQgKSB8fCAnVW5hYmxlIHRvIHNhdmUgZ2VuZXJhbCBhdmFpbGFiaWxpdHkgc2V0dGluZ3MuJywgJ2Vycm9yJywgMTAwMDAgKTtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdHNldF9idXN5KCAkYnV0dG9uLCB0cnVlICk7XHJcblxyXG5cdFx0JC5hamF4KCB7XHJcblx0XHRcdHVybDogY2ZnLmFqYXhfdXJsLFxyXG5cdFx0XHRtZXRob2Q6ICdQT1NUJyxcclxuXHRcdFx0ZGF0YVR5cGU6ICdqc29uJyxcclxuXHRcdFx0ZGF0YTogcGF5bG9hZFxyXG5cdFx0fSApLmRvbmUoIGZ1bmN0aW9uICggcmVzcG9uc2UgKSB7XHJcblx0XHRcdGlmICggISByZXNwb25zZSB8fCAhIHJlc3BvbnNlLnN1Y2Nlc3MgKSB7XHJcblx0XHRcdFx0c2hvd19tZXNzYWdlKCAoIHJlc3BvbnNlICYmIHJlc3BvbnNlLmRhdGEgJiYgcmVzcG9uc2UuZGF0YS5tZXNzYWdlICkgfHwgKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5zYXZlX2ZhaWxlZCApIHx8ICdVbmFibGUgdG8gc2F2ZSBnZW5lcmFsIGF2YWlsYWJpbGl0eSBzZXR0aW5ncy4nLCAnZXJyb3InLCAxMDAwMCApO1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0aWYgKCByZXNwb25zZS5kYXRhICYmIHJlc3BvbnNlLmRhdGEuc2V0dGluZ3MgJiYgcmVzcG9uc2UuZGF0YS5zZXR0aW5ncy5oaW50cyApIHtcclxuXHRcdFx0XHR1cGRhdGVfaGludHMoIHJlc3BvbnNlLmRhdGEuc2V0dGluZ3MuaGludHMgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRpZiAoIHJlc3BvbnNlLmRhdGEgJiYgcmVzcG9uc2UuZGF0YS5zZXR0aW5ncyApIHtcblx0XHRcdFx0Y2ZnLnNldHRpbmdzID0gcmVzcG9uc2UuZGF0YS5zZXR0aW5ncztcblx0XHRcdFx0aWYgKCByZXNwb25zZS5kYXRhLnNldHRpbmdzLndvcmtpbmdfdGltZSApIHtcblx0XHRcdFx0XHRhcHBseV93b3JraW5nX3RpbWVfc2V0dGluZ3NfdG9fZm9ybSggcmVzcG9uc2UuZGF0YS5zZXR0aW5ncy53b3JraW5nX3RpbWUsICQoICcjd3BiY19hZ19yZXNvdXJjZV9pZCcgKS52YWwoKSApO1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cclxuXHRcdFx0bG9hZF9jYWxlbmRhcl9wcmV2aWV3KCk7XHJcblx0XHRcdGRvY3VtZW50LmRpc3BhdGNoRXZlbnQoIG5ldyBDdXN0b21FdmVudCggJ3dwYmM6YXZhaWxhYmlsaXR5LWdlbmVyYWw6c2V0dGluZ3Mtc2F2ZWQnLCB7XHJcblx0XHRcdFx0ZGV0YWlsOiB7XHJcblx0XHRcdFx0XHRzZXR0aW5nczogcmVzcG9uc2UuZGF0YSAmJiByZXNwb25zZS5kYXRhLnNldHRpbmdzID8gcmVzcG9uc2UuZGF0YS5zZXR0aW5ncyA6IHt9XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9ICkgKTtcclxuXHRcdFx0c2hvd19tZXNzYWdlKCAoIHJlc3BvbnNlLmRhdGEgJiYgcmVzcG9uc2UuZGF0YS5tZXNzYWdlICkgfHwgKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5zYXZlZCApIHx8ICdHZW5lcmFsIGF2YWlsYWJpbGl0eSBzZXR0aW5ncyB1cGRhdGVkLicsICdzdWNjZXNzJywgMjAwMCApO1xyXG5cdFx0fSApLmZhaWwoIGZ1bmN0aW9uICgganFfeGhyICkge1xuXHRcdFx0dmFyIHJlc3BvbnNlX21lc3NhZ2UgPSBqcV94aHIgJiYganFfeGhyLnJlc3BvbnNlSlNPTiAmJiBqcV94aHIucmVzcG9uc2VKU09OLmRhdGEgJiYganFfeGhyLnJlc3BvbnNlSlNPTi5kYXRhLm1lc3NhZ2Vcblx0XHRcdFx0PyBqcV94aHIucmVzcG9uc2VKU09OLmRhdGEubWVzc2FnZVxuXHRcdFx0XHQ6ICcnO1xuXG5cdFx0XHRzaG93X21lc3NhZ2UoIHJlc3BvbnNlX21lc3NhZ2UgfHwgKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5zYXZlX2ZhaWxlZCApIHx8ICdVbmFibGUgdG8gc2F2ZSBnZW5lcmFsIGF2YWlsYWJpbGl0eSBzZXR0aW5ncy4nLCAnZXJyb3InLCAxMDAwMCApO1xuXHRcdH0gKS5hbHdheXMoIGZ1bmN0aW9uICgpIHtcblx0XHRcdHNldF9idXN5KCAkYnV0dG9uLCBmYWxzZSApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gcmVzZXRfc2V0dGluZ3MoIGJ1dHRvbiApIHtcclxuXHRcdHZhciBjb25maXJtX21lc3NhZ2UgPSAoIGNmZy5pMThuICYmIGNmZy5pMThuLnJlc2V0X2NvbmZpcm0gKSB8fCAnUmVzZXQgZ2VuZXJhbCBhdmFpbGFiaWxpdHkgc2V0dGluZ3MgdG8gZGVmYXVsdCB2YWx1ZXM/JztcclxuXHRcdHZhciBkZWZhdWx0X3NldHRpbmdzID0gY2ZnLmRlZmF1bHRfc2V0dGluZ3MgfHwge1xyXG5cdFx0XHR3ZWVrZGF5czogW10sXHJcblx0XHRcdGJvb2tpbmdfdW5hdmFpbGFibGVfZGF5c19udW1fZnJvbV90b2RheTogJzAnLFxyXG5cdFx0XHRib29raW5nX2F2YWlsYWJsZV9kYXlzX251bV9mcm9tX3RvZGF5OiAnJyxcclxuXHRcdFx0Ym9va2luZ191bmF2YWlsYWJsZV9leHRyYV9pbl9vdXQ6ICcnLFxyXG5cdFx0XHRib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX21pbnV0ZXNfaW46ICcnLFxyXG5cdFx0XHRib29raW5nX3VuYXZhaWxhYmxlX2V4dHJhX21pbnV0ZXNfb3V0OiAnJyxcclxuXHRcdFx0Ym9va2luZ191bmF2YWlsYWJsZV9leHRyYV9kYXlzX2luOiAnJyxcclxuXHRcdFx0Ym9va2luZ191bmF2YWlsYWJsZV9leHRyYV9kYXlzX291dDogJycsXHJcblx0XHRcdHdvcmtpbmdfdGltZToge31cclxuXHRcdH07XHJcblxyXG5cdFx0aWYgKCAhIHcuY29uZmlybSggY29uZmlybV9tZXNzYWdlICkgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRhcHBseV9zZXR0aW5nc190b19mb3JtKCBkZWZhdWx0X3NldHRpbmdzICk7XHJcblx0XHRsb2FkX2NhbGVuZGFyX3ByZXZpZXcoKTtcclxuXHRcdHNob3dfbWVzc2FnZSggKCBjZmcuaTE4biAmJiBjZmcuaTE4bi5yZXNldF9hcHBsaWVkICkgfHwgJ0RlZmF1bHQgYXZhaWxhYmlsaXR5IHNldHRpbmdzIGFyZSByZWFkeSBmb3IgcHJldmlldy4gQ2xpY2sgU2F2ZSBDaGFuZ2VzIHRvIGFwcGx5IHRoZW0uJywgJ3N1Y2Nlc3MnLCA0MDAwICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBvYnNlcnZlX2NhbGVuZGFyX2NoYW5nZXMoKSB7XHJcblx0XHR2YXIgdGFyZ2V0ID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvciggJ1tkYXRhLXdwYmMtYWctY2FsZW5kYXItcGFuZWw9XCIxXCJdJyApO1xyXG5cclxuXHRcdGlmICggISB0YXJnZXQgfHwgISB3Lk11dGF0aW9uT2JzZXJ2ZXIgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIG9ic2VydmVyICkge1xyXG5cdFx0XHRvYnNlcnZlci5kaXNjb25uZWN0KCk7XHJcblx0XHR9XHJcblxyXG5cdFx0b2JzZXJ2ZXIgPSBuZXcgTXV0YXRpb25PYnNlcnZlciggc2NoZWR1bGVfcHJldmlld19yZWZyZXNoICk7XHJcblx0XHRvYnNlcnZlci5vYnNlcnZlKCB0YXJnZXQsIHtcclxuXHRcdFx0Y2hpbGRMaXN0OiB0cnVlLFxyXG5cdFx0XHRzdWJ0cmVlOiB0cnVlXHJcblx0XHR9ICk7XHJcblx0fVxyXG5cclxuXHQkKCBkb2N1bWVudCApLm9uKCAnY2xpY2snLCAnLndwYmNfYWdfcmlnaHRiYXJfdGFicyBbcm9sZT1cInRhYlwiXScsIGZ1bmN0aW9uICgpIHtcclxuXHRcdHN3aXRjaF9wYW5lbCggJCggdGhpcyApICk7XHJcblx0fSApO1xyXG5cclxuXHQkKCBkb2N1bWVudCApLm9uKCAnY2xpY2snLCAnLndwYmNfYWdfcmlnaHRiYXJfcGFuZWxzIC5ncm91cF9faGVhZGVyJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0dG9nZ2xlX2dyb3VwKCAkKCB0aGlzICkgKTtcclxuXHR9ICk7XHJcblxyXG5cdCQoIGRvY3VtZW50ICkub24oICdzdWJtaXQnLCAnW2RhdGEtd3BiYy1hZy1wcmV2aWV3LXRvb2xiYXI9XCIxXCJdJywgZnVuY3Rpb24gKCBldmVudCApIHtcclxuXHRcdGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRsb2FkX2NhbGVuZGFyX3ByZXZpZXcoKTtcclxuXHR9ICk7XHJcblxyXG5cdCQoIGRvY3VtZW50ICkub24oICdjaGFuZ2UnLCAnI3dwYmNfYWdfcmVzb3VyY2VfaWQsICN3cGJjX2FnX21vbnRoc19jb3VudCcsIGxvYWRfY2FsZW5kYXJfcHJldmlldyApO1xyXG5cclxuXHQkKCBkb2N1bWVudCApLm9uKCAnY2hhbmdlJywgJyN3cGJjX2FnX3Jlc291cmNlX2lkJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0Y2ZnLnNldHRpbmdzID0gY2ZnLnNldHRpbmdzIHx8IHt9O1xyXG5cdFx0Y2ZnLnNldHRpbmdzLndvcmtpbmdfdGltZSA9IGdldF93b3JraW5nX3RpbWVfc2V0dGluZ3NfZnJvbV9mb3JtKCk7XHJcblx0XHRhcHBseV93b3JraW5nX3RpbWVfc2V0dGluZ3NfdG9fZm9ybSggY2ZnLnNldHRpbmdzLndvcmtpbmdfdGltZSwgJCggdGhpcyApLnZhbCgpICk7XHJcblx0fSApO1xyXG5cclxuXHQkKCBkb2N1bWVudCApLm9uKCAnaW5wdXQgY2hhbmdlJywgJ1tkYXRhLXdwYmMtYWctcmFuZ2UtZm9yXScsIGZ1bmN0aW9uICgpIHtcclxuXHRcdHN5bmNfc2VsZWN0X2Zyb21fcmFuZ2UoIHRoaXMgKTtcclxuXHRcdHNjaGVkdWxlX3ByZXZpZXdfcmVmcmVzaCgpO1xyXG5cdH0gKTtcclxuXHJcblx0JCggZG9jdW1lbnQgKS5vbiggJ2NoYW5nZScsICdbZGF0YS13cGJjLWFnLXNldHRpbmdzLWZvcm09XCIxXCJdIHNlbGVjdCcsIGZ1bmN0aW9uICgpIHtcclxuXHRcdHN5bmNfcmFuZ2VfZnJvbV9zZWxlY3QoIHRoaXMgKTtcclxuXHR9ICk7XHJcblxyXG5cdCQoIGRvY3VtZW50ICkub24oICdjbGljaycsICdbZGF0YS13cGJjLWFnLXN0ZXBwZXJdJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0c3RlcF9zZWxlY3RfdmFsdWUoIHRoaXMgKTtcclxuXHR9ICk7XHJcblxyXG5cdCQoIGRvY3VtZW50ICkub24oICdjaGFuZ2UnLCAnaW5wdXRbbmFtZT1cImJvb2tpbmdfdW5hdmFpbGFibGVfZXh0cmFfaW5fb3V0XCJdJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0cmVmcmVzaF9idWZmZXJfZmllbGRzKCk7XHJcblx0XHRzY2hlZHVsZV9wcmV2aWV3X3JlZnJlc2goKTtcclxuXHR9ICk7XHJcblxyXG5cdCQoIGRvY3VtZW50ICkub24oICdjaGFuZ2UnLCAnaW5wdXRbbmFtZT1cImJvb2tpbmdfd29ya2luZ190aW1lX2VuYWJsZWRcIl0nLCByZWZyZXNoX3dvcmtpbmdfdGltZV9wYW5lbHMgKTtcclxuXHJcblx0JCggZG9jdW1lbnQgKS5vbiggJ2NoYW5nZScsICdpbnB1dFtuYW1lPVwiYm9va2luZ193b3JraW5nX3RpbWVfcmVzb3VyY2VfbW9kZVwiXScsIHJlZnJlc2hfd29ya2luZ190aW1lX3BhbmVscyApO1xuXG5cdCQoIGRvY3VtZW50ICkub24oICdjaGFuZ2UnLCAnW2RhdGEtd3BiYy13b3JraW5nLXRpbWUtZGF5LXRvZ2dsZT1cIjFcIl0nLCBmdW5jdGlvbiAoKSB7XG5cdFx0cmVmcmVzaF93b3JraW5nX3RpbWVfZGF5KCAkKCB0aGlzICkuY2xvc2VzdCggJ1tkYXRhLXdwYmMtd29ya2luZy10aW1lLWRheV0nICkgKTtcblx0fSApO1xuXG5cdCQoIGRvY3VtZW50ICkub24oICdjbGljaycsICdbZGF0YS13cGJjLWFkZC13b3JraW5nLXRpbWUtaW50ZXJ2YWw9XCIxXCJdJywgZnVuY3Rpb24gKCkge1xuXHRcdGFkZF93b3JraW5nX3RpbWVfaW50ZXJ2YWwoIHRoaXMgKTtcblx0fSApO1xuXG5cdCQoIGRvY3VtZW50ICkub24oICdjbGljaycsICdbZGF0YS13cGJjLXJlbW92ZS13b3JraW5nLXRpbWUtaW50ZXJ2YWw9XCIxXCJdJywgZnVuY3Rpb24gKCkge1xuXHRcdHJlbW92ZV93b3JraW5nX3RpbWVfaW50ZXJ2YWwoIHRoaXMgKTtcblx0fSApO1xuXHJcblx0JCggZG9jdW1lbnQgKS5vbiggJ2NoYW5nZScsICdbZGF0YS13cGJjLWFnLXNldHRpbmdzLWZvcm09XCIxXCJdIGlucHV0LCBbZGF0YS13cGJjLWFnLXNldHRpbmdzLWZvcm09XCIxXCJdIHNlbGVjdCcsIHNjaGVkdWxlX3ByZXZpZXdfcmVmcmVzaCApO1xyXG5cclxuXHQkKCBkb2N1bWVudCApLm9uKCAnc3VibWl0JywgJ1tkYXRhLXdwYmMtYWctc2V0dGluZ3MtZm9ybT1cIjFcIl0nLCBmdW5jdGlvbiAoIGV2ZW50ICkge1xyXG5cdFx0ZXZlbnQucHJldmVudERlZmF1bHQoKTtcclxuXHRcdHNhdmVfc2V0dGluZ3MoICQoICdbZGF0YS13cGJjLWFnLXNhdmU9XCIxXCJdJyApLmZpcnN0KCkgKTtcclxuXHR9ICk7XHJcblxyXG5cdCQoIGRvY3VtZW50ICkub24oICdjbGljaycsICdbZGF0YS13cGJjLWFnLXNhdmU9XCIxXCJdJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0c2F2ZV9zZXR0aW5ncyggdGhpcyApO1xyXG5cdH0gKTtcclxuXHJcblx0JCggZG9jdW1lbnQgKS5vbiggJ2NsaWNrJywgJ1tkYXRhLXdwYmMtYWctcmVzZXQ9XCIxXCJdJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0cmVzZXRfc2V0dGluZ3MoIHRoaXMgKTtcclxuXHR9ICk7XHJcblxyXG5cdCQoIGRvY3VtZW50ICkucmVhZHkoIGZ1bmN0aW9uICgpIHtcclxuXHRcdGFwcGx5X3dvcmtpbmdfdGltZV9zZXR0aW5nc190b19mb3JtKCAoIGNmZy5zZXR0aW5ncyAmJiBjZmcuc2V0dGluZ3Mud29ya2luZ190aW1lICkgfHwgKCBjZmcuZGVmYXVsdF9zZXR0aW5ncyAmJiBjZmcuZGVmYXVsdF9zZXR0aW5ncy53b3JraW5nX3RpbWUgKSB8fCB7fSwgJCggJyN3cGJjX2FnX3Jlc291cmNlX2lkJyApLnZhbCgpICk7XHJcblx0XHRhcHBseV9vcGVuX3NlY3Rpb25fZnJvbV91cmwoKTtcclxuXHRcdHJlZnJlc2hfYnVmZmVyX2ZpZWxkcygpO1xyXG5cdFx0c3luY19hbGxfcmFuZ2VzKCk7XHJcblx0XHRvYnNlcnZlX2NhbGVuZGFyX2NoYW5nZXMoKTtcclxuXHRcdHNjaGVkdWxlX3ByZXZpZXdfcmVmcmVzaCgpO1xyXG5cdFx0c2V0VGltZW91dCggc2NoZWR1bGVfcHJldmlld19yZWZyZXNoLCA2MDAgKTtcclxuXHR9ICk7XHJcbn0oIGpRdWVyeSwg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
