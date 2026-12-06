"use strict";

/**
 * Time Slots Availability UI.
 */
(function ($) {
  'use strict';

  var zoomSteps = [60, 30, 15, 10, 5];
  var currentMode = 'block';
  var selectionRanges = [];
  var activeSelectionId = '';
  var rowTemplates = [];
  var nextSelectionId = 1;
  var nextTooltipScopeId = 1;
  var activeLoadRequest = null;
  var activeLoadRequestId = 0;
  var activeSaveRequest = null;
  function pad_2(value) {
    return (value < 10 ? '0' : '') + value;
  }
  function trim_text(value) {
    return String(value || '').replace(/^\s+|\s+$/g, '');
  }
  function minutes_to_time(minutes) {
    var hours = Math.floor(minutes / 60);
    var mins = minutes % 60;
    return pad_2(hours) + ':' + pad_2(mins);
  }
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  function snap_minute(minute, step) {
    return Math.round(minute / step) * step;
  }
  function get_grid_config($grid) {
    return {
      start: parseInt($grid.attr('data-wpbc-ts-start'), 10) || 0,
      end: parseInt($grid.attr('data-wpbc-ts-end'), 10) || 1440,
      step: parseInt($grid.attr('data-wpbc-ts-step'), 10) || 15
    };
  }
  function get_control($page, name) {
    var $control = $page.find('[data-wpbc-ts-control="' + name + '"]').first();
    if (!$control.length) {
      $control = $page.find('#wpbc_ts_' + name).first();
    }
    return $control;
  }
  function percent_for_minute(minute, config) {
    return (minute - config.start) / (config.end - config.start) * 100;
  }
  function normalize_selection_range(start, end, config) {
    start = clamp(snap_minute(start, config.step), config.start, config.end);
    end = clamp(snap_minute(end, config.step), config.start, config.end);
    if (start === end) {
      end = clamp(start + config.step, config.start, config.end);
      if (start === end) {
        start = clamp(end - config.step, config.start, config.end);
      }
    }
    return {
      start: Math.min(start, end),
      end: Math.max(start, end)
    };
  }
  function get_selection_by_id(selectionId) {
    var found = null;
    $.each(selectionRanges, function (index, item) {
      if (item.id === selectionId) {
        found = item;
        return false;
      }
      return true;
    });
    return found;
  }
  function render_axis($grid) {
    var config = get_grid_config($grid);
    var $axis = $grid.find('.wpbc_ts_time_axis');
    var html = '';
    var minute;
    var slotCount = Math.max(1, (config.end - config.start) / config.step);
    var visibleHours = Math.max(1, (config.end - config.start) / 60);
    var axisFontSize = clamp(Math.round(16 - visibleHours * 0.25), 10, 13);
    var axisFontWeight = visibleHours <= 10 ? 550 : 400;
    var firstHour = Math.ceil(config.start / 60) * 60;
    $grid.css('--wpbc-ts-slot-count', String(slotCount));
    $grid.css('--wpbc-ts-axis-label-size', axisFontSize + 'px');
    $grid.css('--wpbc-ts-axis-label-weight', String(axisFontWeight));
    for (minute = firstHour; minute <= config.end; minute += 60) {
      html += '<span class="wpbc_ts_axis_label" style="left:' + percent_for_minute(minute, config) + '%;">' + minutes_to_time(minute) + '</span>';
      html += '<span class="wpbc_ts_axis_tick" style="left:' + percent_for_minute(minute, config) + '%;"></span>';
      if (minute + 30 < config.end) {
        html += '<span class="wpbc_ts_axis_dot" style="left:' + percent_for_minute(minute + 30, config) + '%;"></span>';
      }
    }
    for (minute = config.start + config.step; minute < config.end; minute += config.step) {
      if (0 === minute % 60 || 30 === minute % 60) {
        continue;
      }
      html += '<span class="wpbc_ts_axis_minor" style="left:' + percent_for_minute(minute, config) + '%;"></span>';
    }
    $axis.html(html);
    refresh_floating_header($grid.closest('.wpbc_ts_page'));
  }
  function position_bars($grid) {
    var config = get_grid_config($grid);
    $grid.find('.wpbc_ts_bar').each(function () {
      var $bar = $(this);
      var start = parseInt($bar.attr('data-wpbc-ts-start'), 10);
      var end = parseInt($bar.attr('data-wpbc-ts-end'), 10);
      var visibleStart = clamp(start, config.start, config.end);
      var visibleEnd = clamp(end, config.start, config.end);
      var left;
      var width;
      if (visibleEnd <= config.start || visibleStart >= config.end || visibleStart >= visibleEnd) {
        $bar.hide();
        return;
      }
      left = percent_for_minute(visibleStart, config);
      width = percent_for_minute(visibleEnd, config) - left;
      $bar.show().css({
        left: left + '%',
        width: width + '%'
      });
    });
  }
  function render_timeline_bars($page, bars) {
    var settings = window.wpbc_availability_timeslots_page || {};
    var labels = settings.i18n || {};
    $page.find('.wpbc_ts_bar[data-wpbc-ts-source="server"]').remove();
    $.each(bars || {}, function (date, resources) {
      var $row = $page.find('.wpbc_ts_row[data-wpbc-ts-date="' + date + '"]');
      if (!$row.length || !resources) {
        return;
      }
      $.each(resources, function (resourceId, resourceBars) {
        $.each(resourceBars || [], function (index, interval) {
          var type = 'blocked' === interval.type ? 'blocked' : 'unavailable_day' === interval.type ? 'unavailable_day' : 'working_time' === interval.type ? 'working_time' : 'booked';
          var icon = 'booked' === type ? 'wpbc_icn_lock' : 'unavailable_day' === type ? 'wpbc_icn_event_busy' : 'working_time' === type ? 'wpbc-bi-clock-history' : 'wpbc_icn_do_not_disturb_on';
          var tooltip = interval.tooltip || '';
          var $bar = $('<div class="wpbc_ts_bar" data-wpbc-ts-source="server"></div>');
          var $iconWrap;
          if ('booked' === type && interval.booking_url) {
            $iconWrap = $('<a class="wpbc_ts_booking_link tooltip_top" rel="noopener noreferrer"><span></span></a>');
            $iconWrap.attr('href', interval.booking_url).attr('data-wpbc-ts-booking-id', interval.booking_id || '').attr('aria-label', (labels.open_booking || 'Open booking in Booking Listing') + (interval.booking_id ? ': ' + interval.booking_id : '')).attr('data-original-title', tooltip || '');
          } else if (('unavailable_day' === type || 'working_time' === type) && interval.rule_url) {
            $iconWrap = $('<a class="wpbc_ts_rule_link tooltip_top"><span></span></a>');
            $iconWrap.attr('href', interval.rule_url).attr('data-wpbc-ts-rule-source', interval.rule_source || interval.source_type || '').attr('aria-label', (labels.open_availability_rule || 'Open availability settings') + (interval.status_title ? ': ' + interval.status_title : '')).attr('data-original-title', tooltip || '');
          } else {
            $iconWrap = $('<span class="wpbc_ts_bar_icon tooltip_top"><span></span></span>').attr('data-original-title', tooltip || '');
          }
          $bar.addClass('wpbc_ts_bar_' + type).attr('data-wpbc-ts-start', parseInt(interval.start_minute, 10)).attr('data-wpbc-ts-end', parseInt(interval.end_minute, 10)).attr('data-wpbc-ts-resource-id', resourceId).attr('data-wpbc-ts-booking-id', interval.booking_id || '').attr('data-wpbc-ts-booking-url', interval.booking_url || '').attr('data-wpbc-ts-rule-url', interval.rule_url || '').attr('data-wpbc-ts-unavailable-id', interval.unavailable_timeslot_id || '').attr('data-wpbc-ts-source-type', interval.source_type || '').attr('data-wpbc-ts-editable', false === interval.editable ? '0' : '1');
          if (tooltip) {
            $bar.attr('data-original-title', tooltip).addClass('tooltip_top');
          }
          $iconWrap.find('span').addClass(icon);
          $bar.append($iconWrap);
          $row.find('.wpbc_ts_lane').append($bar);
        });
      });
    });
    position_bars($page.find('.wpbc_ts_grid'));
    refresh_bar_tooltips($page);
  }
  function load_blocked_intervals($page) {
    var settings = window.wpbc_availability_timeslots_page || {};
    var $dateRange = get_control($page, 'date_range');
    var labels = settings.i18n || {};
    var requestId;
    if (!settings.ajax_url) {
      return;
    }
    if (activeLoadRequest && activeLoadRequest.readyState !== 4) {
      activeLoadRequest.abort();
    }
    requestId = ++activeLoadRequestId;
    set_timeline_loading($page, true, labels.loading || 'Loading');
    activeLoadRequest = $.post(settings.ajax_url, {
      action: 'WPBC_AJX_AVAILABILITY_TIMESLOTS_READ',
      nonce: settings.nonce,
      resource_id: get_control($page, 'resource').val(),
      date_start: $dateRange.attr('data-wpbc-ts-start'),
      date_end: $dateRange.attr('data-wpbc-ts-end')
    }).done(function (response) {
      if (requestId !== activeLoadRequestId) {
        return;
      }
      if (response && response.success && response.data) {
        render_timeline_bars($page, response.data.bars);
      }
    }).fail(function (xhr, textStatus) {
      if ('abort' !== textStatus && window.wpbc_admin_show_message) {
        wpbc_admin_show_message(labels.save_error || 'Unable to save time-slot availability.', 'error', 5000);
      }
    }).always(function () {
      if (requestId === activeLoadRequestId) {
        set_timeline_loading($page, false);
      }
    });
  }
  function get_rows_between($page, startRow, endRow) {
    var startIndex = parseInt(startRow, 10);
    var endIndex = parseInt(endRow, 10);
    var min = Math.min(startIndex, endIndex);
    var max = Math.max(startIndex, endIndex);
    var rows = [];
    var i;
    for (i = min; i <= max; i++) {
      if ($page.find('.wpbc_ts_row[data-wpbc-ts-row="' + i + '"]').length) {
        rows.push(String(i));
      }
    }
    return rows;
  }
  function row_label($page, rowId) {
    return trim_text($page.find('.wpbc_ts_row[data-wpbc-ts-row="' + rowId + '"] .wpbc_ts_row_label_text').text());
  }
  function escape_html(value) {
    return $('<div />').text(value).html();
  }
  function position_loading_overlay($page) {
    var $card = $page.find('.wpbc_ts_timeline_card').first();
    var card = $card.get(0);
    var $overlay = $card.find('.wpbc_ts_loading_overlay').first();
    if (!card || !$overlay.length) {
      return;
    }
    $overlay.css({
      width: card.clientWidth + 'px',
      height: card.clientHeight + 'px',
      transform: 'translate(' + card.scrollLeft + 'px,' + card.scrollTop + 'px)'
    });
  }
  function set_timeline_loading($page, isLoading, label) {
    var $card = $page.find('.wpbc_ts_timeline_card');
    var $overlay;
    $card.toggleClass('is-loading', !!isLoading).find('.wpbc_ts_loading_overlay').attr('aria-hidden', isLoading ? 'false' : 'true');
    if (label) {
      $overlay = $page.find('.wpbc_ts_loading_overlay').first();
      $overlay.find('.wpbc_spins_loading_container > span').text(label + '...');
    }
    if (isLoading) {
      position_loading_overlay($page);
      $card.off('scroll.wpbc_ts_loading_overlay').on('scroll.wpbc_ts_loading_overlay', function () {
        position_loading_overlay($page);
      });
    } else {
      $card.off('scroll.wpbc_ts_loading_overlay');
      $page.find('.wpbc_ts_loading_overlay').css({
        width: '',
        height: '',
        transform: ''
      });
    }
  }
  function set_action_buttons_busy($page, isBusy) {
    var $scope = $page.add($page.closest('.modal')).add($('.wpbc_ts_rightbar_panels'));
    $scope.find('[data-wpbc-ts-command], .wpbc_ts_clear_selection').toggleClass('disabled', !!isBusy).attr('aria-disabled', isBusy ? 'true' : 'false');
  }
  function is_full_page_component($page) {
    return !$page.hasClass('wpbc_ts_popup') && $page.closest('.wpbc_admin_page__tab__time_slots_availability').length > 0;
  }
  function get_floating_header_namespace($page) {
    return '.wpbc_ts_floating_' + String($page.attr('data-wpbc-ts-id-prefix') || 'page').replace(/[^\w]/g, '_');
  }
  function get_top_nav_bottom() {
    var $topNav = $('.wpbc_ui_el__top_nav:visible').first();
    var rect;
    if (!$topNav.length) {
      return 0;
    }
    rect = $topNav.get(0).getBoundingClientRect();
    return Math.max(0, Math.round(rect.bottom));
  }
  function ensure_floating_header($page) {
    var $floating = $page.children('.wpbc_ts_floating_header');
    var $header;
    if ($floating.length) {
      return $floating;
    }
    $header = $page.find('.wpbc_ts_grid > .wpbc_ts_header').first();
    $floating = $('<div class="wpbc_ts_floating_header" aria-hidden="true"></div>').appendTo($page);
    if ($header.length) {
      $floating.append($header.clone(false, false));
    }
    return $floating;
  }
  function sync_floating_header($page) {
    var $floating;
    var $card;
    var $grid;
    var $header;
    var card;
    var cardRect;
    var headerRect;
    var topOffset;
    var shouldShow;
    if (!is_full_page_component($page)) {
      return;
    }
    $floating = ensure_floating_header($page);
    $card = $page.find('.wpbc_ts_timeline_card').first();
    $grid = $page.find('.wpbc_ts_grid').first();
    $header = $grid.find('> .wpbc_ts_header').first();
    card = $card.get(0);
    if (!card || !$grid.length || !$header.length) {
      $floating.removeClass('is-visible');
      return;
    }
    cardRect = card.getBoundingClientRect();
    headerRect = $header.get(0).getBoundingClientRect();
    topOffset = get_top_nav_bottom();
    shouldShow = headerRect.top < topOffset && cardRect.bottom > topOffset + headerRect.height;
    if (!shouldShow) {
      $floating.removeClass('is-visible');
      return;
    }
    $floating.css({
      top: topOffset + 'px',
      left: Math.round(cardRect.left) + 'px',
      width: Math.round(card.clientWidth) + 'px',
      '--wpbc-ts-floating-scroll-left': -1 * card.scrollLeft + 'px',
      '--wpbc-ts-floating-scroll-left-abs': card.scrollLeft + 'px'
    }).addClass('is-visible');
    $floating.children('.wpbc_ts_header').css('width', Math.round($grid.outerWidth()) + 'px');
  }
  function refresh_floating_header($page) {
    var $floating;
    var $header;
    if (!$page || !$page.length || !is_full_page_component($page)) {
      return;
    }
    $floating = $page.children('.wpbc_ts_floating_header');
    if (!$floating.length) {
      return;
    }
    $header = $page.find('.wpbc_ts_grid > .wpbc_ts_header').first();
    $floating.empty();
    if ($header.length) {
      $floating.append($header.clone(false, false));
    }
    sync_floating_header($page);
  }
  function bind_floating_header($page) {
    var namespace;
    if (!is_full_page_component($page)) {
      return;
    }
    namespace = get_floating_header_namespace($page);
    ensure_floating_header($page);
    $(window).off('scroll' + namespace + ' resize' + namespace).on('scroll' + namespace + ' resize' + namespace, function () {
      sync_floating_header($page);
    });
    $page.find('.wpbc_ts_timeline_card').off('scroll' + namespace).on('scroll' + namespace, function () {
      sync_floating_header($page);
    });
    $(document).off('click' + namespace).on('click' + namespace, '.wpbc_ui__top_nav__btn_show_left_vertical_nav, .wpbc_ui__top_nav__btn_show_right_vertical_nav, .wpbc_ui__top_nav__btn_full_screen, .wpbc_ui__top_nav__btn_normal_screen', function () {
      window.setTimeout(function () {
        sync_floating_header($page);
      }, 80);
    });
    sync_floating_header($page);
  }
  function refresh_bar_tooltips($page) {
    var $tooltipScope = $page.find('.wpbc_ts_timeline_card').first();
    var tooltipScopeId;
    var didInitializeTooltips = false;
    $page.find('.wpbc_ts_bar.tooltip_top, .wpbc_ts_bar_icon.tooltip_top, .wpbc_ts_booking_link.tooltip_top, .wpbc_ts_rule_link.tooltip_top').each(function () {
      if (this._tippy) {
        this._tippy.destroy();
      }
    });
    if ('function' === typeof window.wpbc_define_tippy_tooltips) {
      if ($tooltipScope.length) {
        tooltipScopeId = $tooltipScope.attr('id');
        if (!tooltipScopeId) {
          tooltipScopeId = 'wpbc_ts_timeline_tooltip_scope_' + nextTooltipScopeId;
          nextTooltipScopeId++;
          $tooltipScope.attr('id', tooltipScopeId);
        }
        didInitializeTooltips = window.wpbc_define_tippy_tooltips('#' + tooltipScopeId + ' ');
      }
      if (didInitializeTooltips) {
        return;
      }
    }
    $page.find('[data-original-title]').each(function () {
      if (!$(this).attr('title')) {
        $(this).attr('title', $(this).attr('data-original-title'));
      }
    });
  }
  function is_booking_listing_search_available() {
    return 'function' === typeof window.wpbc_ajx_booking_send_search_request_with_params && 'undefined' !== typeof window.wpbc_ajx_booking_listing && $('#wpbc_search_field').length;
  }
  function close_time_slots_popup($page, afterClose) {
    var $modal = $page.closest('.wpbc_modal__availability_timeslots__section, .modal');
    var isCallbackDone = false;
    var run_callback = function () {
      if (isCallbackDone) {
        return;
      }
      isCallbackDone = true;
      if ('function' === typeof afterClose) {
        afterClose();
      }
    };
    if (!$modal.length) {
      run_callback();
      return;
    }
    if (!$modal.is(':visible')) {
      run_callback();
      return;
    }
    if ('function' === typeof afterClose) {
      $modal.one('hidden.wpbc.modal hidden.bs.modal', run_callback);
      window.setTimeout(run_callback, 500);
    }
    if ('function' === typeof $modal.wpbc_my_modal) {
      $modal.wpbc_my_modal('hide');
      return;
    }
    if ('function' === typeof $modal.modal) {
      $modal.modal('hide');
      return;
    }
    $modal.find('[data-dismiss="modal"]').first().trigger('click');
  }
  function search_booking_in_current_listing($page, bookingId) {
    var keyword = 'id:' + parseInt(bookingId, 10);
    $('#wpbc_search_field').val(keyword);
    close_time_slots_popup($page);
    window.wpbc_ajx_booking_send_search_request_with_params({
      'keyword': keyword,
      'page_num': 1
    });
  }
  function handle_booked_bar_click($page, event) {
    var $bar = $(event.currentTarget);
    var $link = $(event.target).closest('.wpbc_ts_booking_link');
    var bookingId = $bar.attr('data-wpbc-ts-booking-id') || $link.attr('data-wpbc-ts-booking-id');
    var bookingUrl = $bar.attr('data-wpbc-ts-booking-url') || $link.attr('href');
    if (!bookingId) {
      return;
    }
    if (is_booking_listing_search_available()) {
      event.preventDefault();
      event.stopPropagation();
      search_booking_in_current_listing($page, bookingId);
      return;
    }
    if (!$link.length && bookingUrl) {
      event.preventDefault();
      window.location.href = bookingUrl;
    }
  }
  function unique_dates_from_selections($page) {
    var dates = {};
    $.each(selectionRanges, function (index, item) {
      $.each(item.rows, function (rowIndex, rowId) {
        var label = row_label($page, rowId);
        if (label) {
          dates[label] = true;
        }
      });
    });
    return Object.keys(dates);
  }
  function get_selection_payload($page) {
    var payload = [];
    $.each(selectionRanges, function (index, item) {
      $.each(item.rows, function (rowIndex, rowId) {
        var $row = $page.find('.wpbc_ts_row[data-wpbc-ts-row="' + rowId + '"]');
        var date = $row.attr('data-wpbc-ts-date');
        if (!date) {
          return;
        }
        payload.push({
          date: date,
          start_second: item.start * 60,
          end_second: item.end * 60
        });
      });
    });
    payload.sort(function (a, b) {
      if (a.date !== b.date) {
        return a.date < b.date ? -1 : 1;
      }
      if (a.start_second !== b.start_second) {
        return a.start_second - b.start_second;
      }
      return a.end_second - b.end_second;
    });
    return payload;
  }
  function get_selection_dates($page, rows) {
    var dates = [];
    var seen = {};
    $.each(rows || [], function (rowIndex, rowId) {
      var $row = $page.find('.wpbc_ts_row[data-wpbc-ts-row="' + rowId + '"]');
      var date = $row.attr('data-wpbc-ts-date');
      if (date && !seen[date]) {
        seen[date] = true;
        dates.push(date);
      }
    });
    dates.sort();
    return dates;
  }
  function get_active_booking_selection_context($page) {
    var item = activeSelectionId ? get_selection_by_id(activeSelectionId) : null;
    var dates;
    if (!item && 1 === selectionRanges.length) {
      item = selectionRanges[0];
    }
    if (!item || !item.rows || !item.rows.length) {
      return null;
    }
    dates = get_selection_dates($page, item.rows);
    if (!dates.length) {
      return null;
    }
    return {
      resource_id: get_control($page, 'resource').val() || '',
      selected_date: dates[0],
      selected_dates: dates.join(','),
      selected_time: minutes_to_time(item.start) + ' - ' + minutes_to_time(item.end),
      start_second: item.start * 60,
      end_second: item.end * 60
    };
  }
  function create_booking_from_active_selection($page) {
    var settings = window.wpbc_availability_timeslots_page || {};
    var labels = settings.i18n || {};
    var context = get_active_booking_selection_context($page);
    var $addBookingModal = $('#wpbc_modal__add_booking__section');
    if (!context) {
      if (window.wpbc_admin_show_message) {
        wpbc_admin_show_message(labels.select_one_slot_for_booking || 'Select one time range on one date first.', 'warning', 3500);
      }
      return false;
    }
    if ('function' !== typeof window.wpbc_boo_listing__click__add_booking_modal || !$addBookingModal.length || 'function' !== typeof $addBookingModal.wpbc_my_modal) {
      if (window.wpbc_admin_show_message) {
        wpbc_admin_show_message(labels.add_booking_modal_missing || 'Add Booking popup is not available on this page.', 'warning', 5000);
      }
      return false;
    }
    close_time_slots_popup($page, function () {
      window.wpbc_boo_listing__click__add_booking_modal({
        mode: 'add',
        resource_id: context.resource_id,
        booking_form: '',
        selected_dates: context.selected_dates,
        selected_date: context.selected_date,
        selected_time: context.selected_time,
        time_override_enabled: 1,
        time_override_source: 'times_availability',
        time_override_start: minutes_to_time(context.start_second / 60),
        time_override_end: minutes_to_time(context.end_second / 60)
      });
    });
    return true;
  }
  function clone_date(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
  function add_days(date, days) {
    var next = clone_date(date);
    next.setDate(next.getDate() + days);
    return next;
  }
  function format_iso_date(date) {
    return date.getFullYear() + '-' + pad_2(date.getMonth() + 1) + '-' + pad_2(date.getDate());
  }
  function format_row_date(date) {
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return days[date.getDay()] + ' ' + months[date.getMonth()] + ' ' + date.getDate();
  }
  function format_date_range_display(startDate, endDate) {
    return $.datepick.formatDate('M d, yy', startDate) + ' - ' + $.datepick.formatDate('M d, yy', endDate);
  }
  function cache_row_templates($page) {
    if (rowTemplates.length) {
      return;
    }
    rowTemplates = $page.find('.wpbc_ts_row').clone(false).toArray();
    $.each(rowTemplates, function (index, row) {
      $(row).find('.wpbc_ts_selection:not(.wpbc_ts_selection_template)').remove();
      $(row).find('.wpbc_ts_selection_template').removeClass('is-visible is-active').attr('hidden', 'hidden');
    });
  }
  function ensure_row_count($page, count) {
    var $rowsWrap = $page.find('.wpbc_ts_rows');
    var $rows = $rowsWrap.find('.wpbc_ts_row');
    var i;
    var $clone;
    count = Math.max(1, count);
    cache_row_templates($page);
    if ($rows.length > count) {
      $rows.slice(count).remove();
    }
    for (i = $rowsWrap.find('.wpbc_ts_row').length; i < count; i++) {
      $clone = $(rowTemplates[i % rowTemplates.length]).clone(false);
      $clone.find('.wpbc_ts_selection:not(.wpbc_ts_selection_template)').remove();
      $clone.find('.wpbc_ts_selection_template').removeClass('is-visible is-active').attr('hidden', 'hidden');
      $rowsWrap.append($clone);
    }
    $rowsWrap.find('.wpbc_ts_row').each(function (index) {
      $(this).attr('data-wpbc-ts-row', String(index));
    });
  }
  function update_rows_for_date_range($page, startDate, endDate) {
    var dayMs = 24 * 60 * 60 * 1000;
    var daysCount = Math.round((clone_date(endDate).getTime() - clone_date(startDate).getTime()) / dayMs) + 1;
    daysCount = Math.max(1, daysCount);
    ensure_row_count($page, daysCount);
    $page.find('.wpbc_ts_row').each(function (index) {
      var rowDate = add_days(startDate, index);
      $(this).attr('data-wpbc-ts-date', format_iso_date(rowDate)).find('.wpbc_ts_row_label_text').text(format_row_date(rowDate));
    });
    selectionRanges = $.grep(selectionRanges, function (item) {
      item.rows = $.grep(item.rows, function (rowId) {
        return $page.find('.wpbc_ts_row[data-wpbc-ts-row="' + rowId + '"]').length > 0;
      });
      return item.rows.length > 0;
    });
    canonicalize_selections(activeSelectionId);
    position_bars($page.find('.wpbc_ts_grid'));
    render_selections($page);
    sync_floating_header($page);
  }
  function parse_datepick_selection(stringDates, jsDatesArr) {
    var dates = [];
    var parts;
    var start;
    var end;
    if (jsDatesArr && Array.isArray(jsDatesArr.range)) {
      dates = jsDatesArr.range;
    } else if (jsDatesArr && Array.isArray(jsDatesArr.multiple)) {
      dates = jsDatesArr.multiple;
    } else if (Array.isArray(jsDatesArr)) {
      dates = jsDatesArr;
    }
    dates = $.grep(dates, function (date) {
      return date instanceof Date && !isNaN(date.getTime());
    });
    if (dates.length) {
      dates.sort(function (a, b) {
        return clone_date(a).getTime() - clone_date(b).getTime();
      });
      return {
        start: clone_date(dates[0]),
        end: clone_date(dates[dates.length - 1])
      };
    }
    parts = String(stringDates || '').split(' - ');
    start = parse_date_text(parts[0]);
    end = parse_date_text(parts[1] || parts[0]);
    if (start && end) {
      return {
        start: start,
        end: end
      };
    }
    return null;
  }
  function get_datepick_selected_range($date) {
    var inst;
    if (!$.datepick || 'function' !== typeof $.datepick._getInst || !$date.length) {
      return null;
    }
    inst = $.datepick._getInst($date[0]);
    if (!inst) {
      return null;
    }
    return parse_datepick_selection($date.val(), $.datepick._getDate(inst));
  }
  function apply_date_range_selection($page, range, options) {
    var $date = get_control($page, 'date_range');
    var startDate;
    var endDate;
    var startIso;
    var endIso;
    var currentKey;
    var nextKey;
    options = options || {};
    if (!range || !range.start || !range.end) {
      return false;
    }
    startDate = clone_date(range.start);
    endDate = clone_date(range.end);
    if (startDate.getTime() > endDate.getTime()) {
      range = startDate;
      startDate = endDate;
      endDate = range;
    }
    startIso = format_iso_date(startDate);
    endIso = format_iso_date(endDate);
    currentKey = $date.attr('data-wpbc-ts-start') + ':' + $date.attr('data-wpbc-ts-end');
    nextKey = startIso + ':' + endIso;
    if (currentKey === nextKey) {
      $date.val(format_date_range_display(startDate, endDate));
      if (options.force_reload) {
        load_blocked_intervals($page);
      }
      return false;
    }
    $date.attr('data-wpbc-ts-start', startIso).attr('data-wpbc-ts-end', endIso).val(format_date_range_display(startDate, endDate));
    update_rows_for_date_range($page, startDate, endDate);
    load_blocked_intervals($page);
    return true;
  }
  function sync_date_range_from_input($page) {
    var $date = get_control($page, 'date_range');
    var range = get_datepick_selected_range($date) || parse_datepick_selection($date.val(), null);
    apply_date_range_selection($page, range);
  }
  function get_date_range_from_data_attrs($page) {
    var $date = get_control($page, 'date_range');
    var startDate = parse_date_text($date.attr('data-wpbc-ts-start'));
    var endDate = parse_date_text($date.attr('data-wpbc-ts-end'));
    if (startDate && endDate) {
      return {
        start: startDate,
        end: endDate
      };
    }
    return null;
  }
  function get_current_date_range($page) {
    var $date = get_control($page, 'date_range');
    var range = get_date_range_from_data_attrs($page) || parse_datepick_selection($date.val(), null);
    if (range) {
      return range;
    }
    return {
      start: parse_date_text($date.attr('data-wpbc-ts-start')),
      end: parse_date_text($date.attr('data-wpbc-ts-end'))
    };
  }
  function shift_date_range($page, direction) {
    var range = get_current_date_range($page);
    var dayMs = 24 * 60 * 60 * 1000;
    var daysCount;
    var shift;
    if (!range || !range.start || !range.end) {
      return false;
    }
    daysCount = Math.round((clone_date(range.end).getTime() - clone_date(range.start).getTime()) / dayMs) + 1;
    shift = Math.max(1, daysCount) * ('prev' === direction ? -1 : 1);
    clear_selection($page);
    return apply_date_range_selection($page, {
      start: add_days(range.start, shift),
      end: add_days(range.end, shift)
    }, {
      force_reload: true
    });
  }
  function parse_date_text(text) {
    var parsed;
    var sqlMatch;
    text = trim_text(text);
    if (!text) {
      return null;
    }
    sqlMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (sqlMatch) {
      return new Date(parseInt(sqlMatch[1], 10), parseInt(sqlMatch[2], 10) - 1, parseInt(sqlMatch[3], 10));
    }
    if ($.datepick && 'function' === typeof $.datepick.parseDate) {
      try {
        parsed = $.datepick.parseDate('M d, yy', text);
      } catch (error) {
        parsed = null;
      }
    }
    if (!parsed) {
      parsed = new Date(text);
    }
    return parsed instanceof Date && !isNaN(parsed.getTime()) ? clone_date(parsed) : null;
  }
  function set_time_slots_context(context, options) {
    var $context = context ? $(context) : $(document);
    var $page = $context.is('.wpbc_ts_page') ? $context : $context.find('.wpbc_ts_page').first();
    var startDate;
    var endDate;
    var resourceChanged = false;
    var rangeChanged = false;
    options = options || {};
    if (!$page.length) {
      return false;
    }
    init_time_slots_page($page, true);
    if (options.resource_id) {
      resourceChanged = String(get_control($page, 'resource').val()) !== String(options.resource_id);
      get_control($page, 'resource').val(String(options.resource_id));
    }
    startDate = parse_date_text(options.date_start);
    endDate = parse_date_text(options.date_end) || startDate;
    if (startDate && endDate) {
      clear_selection($page);
      rangeChanged = apply_date_range_selection($page, {
        start: startDate,
        end: endDate
      });
    }
    if (resourceChanged && rangeChanged) {
      return true;
    }
    if (resourceChanged || !rangeChanged) {
      load_blocked_intervals($page);
    }
    return true;
  }
  function row_from_pointer($page, event) {
    var original = event.originalEvent || event;
    var point = original.touches && original.touches.length ? original.touches[0] : original;
    var el = document.elementFromPoint(point.clientX, point.clientY);
    var $row = $(el).closest('.wpbc_ts_row');
    if (!$row.length || !$.contains($page[0], $row[0])) {
      return null;
    }
    return $row.attr('data-wpbc-ts-row');
  }
  function minute_from_pointer(event, $lane) {
    var original = event.originalEvent || event;
    var point = original.touches && original.touches.length ? original.touches[0] : original;
    var $grid = $lane.closest('.wpbc_ts_grid');
    var config = get_grid_config($grid);
    var rect = $lane[0].getBoundingClientRect();
    var ratio = (point.clientX - rect.left) / rect.width;
    var minute = config.start + ratio * (config.end - config.start);
    return clamp(snap_minute(minute, config.step), config.start, config.end);
  }
  function create_selection($page, rows, start, end) {
    var $grid = $page.find('.wpbc_ts_grid');
    var config = get_grid_config($grid);
    var range = normalize_selection_range(start, end, config);
    var item = {
      id: 'selection_' + nextSelectionId++,
      start: range.start,
      end: range.end,
      rows: rows.slice(0)
    };
    selectionRanges.push(item);
    activeSelectionId = item.id;
    canonicalize_selections(item.id);
    render_selections($page);
    return get_selection_by_id(activeSelectionId);
  }
  function update_selection($page, selectionId, rows, start, end) {
    var $grid = $page.find('.wpbc_ts_grid');
    var config = get_grid_config($grid);
    var range = normalize_selection_range(start, end, config);
    var item = get_selection_by_id(selectionId);
    if (!item) {
      return;
    }
    item.start = range.start;
    item.end = range.end;
    item.rows = rows.slice(0);
    canonicalize_selections(selectionId);
    render_selections($page);
  }
  function canonicalize_selections(preferredActiveId) {
    var intervals = [];
    var merged = [];
    var groups = [];
    var newActiveId = '';
    $.each(selectionRanges, function (index, item) {
      $.each(item.rows, function (rowIndex, rowId) {
        intervals.push({
          row: parseInt(rowId, 10),
          start: item.start,
          end: item.end,
          active: item.id === preferredActiveId || item.id === activeSelectionId
        });
      });
    });
    intervals.sort(function (a, b) {
      if (a.row !== b.row) {
        return a.row - b.row;
      }
      if (a.start !== b.start) {
        return a.start - b.start;
      }
      return a.end - b.end;
    });
    $.each(intervals, function (index, item) {
      var last = merged[merged.length - 1];
      if (last && last.row === item.row && item.start <= last.end) {
        last.end = Math.max(last.end, item.end);
        last.active = last.active || item.active;
        return;
      }
      merged.push({
        row: item.row,
        start: item.start,
        end: item.end,
        active: item.active
      });
    });
    merged.sort(function (a, b) {
      if (a.start !== b.start) {
        return a.start - b.start;
      }
      if (a.end !== b.end) {
        return a.end - b.end;
      }
      return a.row - b.row;
    });
    $.each(merged, function (index, item) {
      var last = groups[groups.length - 1];
      if (last && last.start === item.start && last.end === item.end && last.lastRow + 1 === item.row) {
        last.rows.push(String(item.row));
        last.lastRow = item.row;
        last.active = last.active || item.active;
        return;
      }
      groups.push({
        start: item.start,
        end: item.end,
        rows: [String(item.row)],
        lastRow: item.row,
        active: item.active
      });
    });
    selectionRanges = $.map(groups, function (item) {
      var id = 'selection_' + nextSelectionId++;
      if (item.active && !newActiveId) {
        newActiveId = id;
      }
      return {
        id: id,
        start: item.start,
        end: item.end,
        rows: item.rows
      };
    });
    activeSelectionId = newActiveId || (selectionRanges[0] ? selectionRanges[0].id : '');
  }
  function render_selections($page) {
    var $grid = $page.find('.wpbc_ts_grid');
    var config = get_grid_config($grid);
    $page.find('.wpbc_ts_selection:not(.wpbc_ts_selection_template)').remove();
    $.each(selectionRanges, function (index, item) {
      var range = normalize_selection_range(item.start, item.end, config);
      var left = percent_for_minute(range.start, config);
      var width = percent_for_minute(range.end, config) - left;
      item.start = range.start;
      item.end = range.end;
      $.each(item.rows, function (rowIndex, rowId) {
        var $row = $page.find('.wpbc_ts_row[data-wpbc-ts-row="' + rowId + '"]');
        var $lane = $row.find('.wpbc_ts_lane');
        var $template = $lane.find('.wpbc_ts_selection_template').first();
        var $selection;
        if (!$lane.length || !$template.length) {
          return;
        }
        $selection = $template.clone(false);
        if ($selection[0]) {
          $selection[0].hidden = false;
          $selection[0].removeAttribute('hidden');
        }
        $selection.removeClass('wpbc_ts_selection_template').addClass('is-visible').toggleClass('is-active', item.id === activeSelectionId).attr('data-wpbc-ts-selection-id', item.id).css({
          left: left + '%',
          width: width + '%'
        });
        $selection.find('.wpbc_ts_time_chip_start').text(minutes_to_time(range.start));
        $selection.find('.wpbc_ts_time_chip_end').text(minutes_to_time(range.end));
        $lane.append($selection);
      });
    });
    update_summary($page);
  }
  function clear_selection($page) {
    selectionRanges = [];
    activeSelectionId = '';
    render_selections($page);
  }
  function update_summary($page) {
    var config = get_grid_config($page.find('.wpbc_ts_grid'));
    var slotCount = 0;
    var dates = {};
    var datesCount = 0;
    var dateText = '-';
    var timeText = '-';
    var details = [];
    var detailsHtml = '';
    $.each(selectionRanges, function (index, item) {
      slotCount += Math.max(0, Math.round((item.end - item.start) / config.step) * item.rows.length);
      $.each(item.rows, function (rowIndex, rowId) {
        var label = row_label($page, rowId);
        if (!label) {
          return;
        }
        dates[label] = true;
        details.push({
          row: parseInt(rowId, 10),
          start: item.start,
          end: item.end,
          label: label
        });
      });
    });
    details.sort(function (a, b) {
      if (a.row !== b.row) {
        return a.row - b.row;
      }
      if (a.start !== b.start) {
        return a.start - b.start;
      }
      return a.end - b.end;
    });
    $.each(details, function (index, item) {
      var timeLabel = minutes_to_time(item.start) + ' - ' + minutes_to_time(item.end);
      detailsHtml += '<div class="wpbc_ts_selection_detail_item">' + '<span class="wpbc_ts_selection_detail_date">' + escape_html(item.label) + '</span>' + '<span class="wpbc_ts_selection_detail_time">' + escape_html(timeLabel) + '</span>' + '</div>';
    });
    datesCount = Object.keys(dates).length;
    if (selectionRanges.length) {
      dateText = datesCount + (1 === datesCount ? ' date' : ' dates');
      timeText = selectionRanges.length + (1 === selectionRanges.length ? ' interval' : ' intervals');
    }
    if (!detailsHtml) {
      detailsHtml = '<div class="wpbc_ts_selection_details_empty">No time slots selected.</div>';
    }
    $(document).find('[data-wpbc-ts-detail="slots"]').text(slotCount);
    $(document).find('[data-wpbc-ts-detail="dates"]').text(dateText);
    $(document).find('[data-wpbc-ts-detail="time"]').text(timeText);
    $(document).find('[data-wpbc-ts-detail="selection_list"]').html(detailsHtml);
  }
  function show_live_tip($page, event) {
    var original = event.originalEvent || event;
    var point = original.touches && original.touches.length ? original.touches[0] : original;
    var $tip = $page.find('.wpbc_ts_live_tip');
    var active = get_selection_by_id(activeSelectionId);
    if (!active) {
      return;
    }
    if (!$tip.length) {
      $tip = $('<div class="wpbc_ts_live_tip"></div>').appendTo($page);
    }
    $tip.text(minutes_to_time(active.start) + ' - ' + minutes_to_time(active.end)).css({
      left: point.pageX + 12 + 'px',
      top: point.pageY - 38 + 'px'
    }).addClass('is-visible');
  }
  function hide_live_tip($page) {
    $page.find('.wpbc_ts_live_tip').removeClass('is-visible');
  }
  function sync_slot_step_controls($page, step) {
    get_control($page, 'slot_step').val(String(step));
    $('#wpbc_ts_side_slot_step').val(String(step));
  }
  function sync_zoom_controls($page, step) {
    var index = zoomSteps.indexOf(step);
    if (-1 === index) {
      index = 2;
    }
    get_control($page, 'zoom').val(String(index));
    $('#wpbc_ts_side_zoom').val(String(index));
  }
  function set_step($page, step) {
    var $grid = $page.find('.wpbc_ts_grid');
    $grid.attr('data-wpbc-ts-step', step);
    sync_slot_step_controls($page, step);
    sync_zoom_controls($page, step);
    render_axis($grid);
    position_bars($grid);
    render_selections($page);
  }
  function sync_visible_time_controls($page, start, end) {
    get_control($page, 'day_start').val(String(start));
    get_control($page, 'day_end').val(String(end));
    get_control($page, 'day_start_slider').val(String(start));
    get_control($page, 'day_end_slider').val(String(end));
    $('#wpbc_ts_side_start').val(String(start));
    $('#wpbc_ts_side_end').val(String(end));
    $('#wpbc_ts_side_start_slider').val(String(start));
    $('#wpbc_ts_side_end_slider').val(String(end));
  }
  function set_visible_time_range($page, start, end) {
    var $grid = $page.find('.wpbc_ts_grid');
    start = parseInt(start, 10);
    end = parseInt(end, 10);
    if (end <= start) {
      if ($(document.activeElement).is('[data-wpbc-ts-control="day_start"], [data-wpbc-ts-control="day_start_slider"], #wpbc_ts_day_start, #wpbc_ts_side_start, #wpbc_ts_day_start_slider, #wpbc_ts_side_start_slider')) {
        start = Math.max(0, end - 60);
      } else {
        end = Math.min(1440, start + 60);
      }
    }
    $grid.attr('data-wpbc-ts-start', start);
    $grid.attr('data-wpbc-ts-end', end);
    sync_visible_time_controls($page, start, end);
    render_axis($grid);
    position_bars($grid);
    render_selections($page);
  }
  function set_mode(mode) {
    currentMode = mode;
  }
  function is_bar_selectable_for_time_action($bar) {
    if (!$bar.length) {
      return true;
    }
    return $bar.hasClass('wpbc_ts_bar_blocked') && '0' !== $bar.attr('data-wpbc-ts-editable');
  }

  /**
   * Notify active administration hosts after an authoritative time-slot save.
   *
   * The notification is data-only and intentionally grants no mutation or
   * authorization authority. Hosts such as Timeline may use it to invalidate
   * their own read caches and request canonical data again.
   *
   * @param {Object} response_data Successful server response data.
   * @return {void}
   */
  function dispatch_availability_timeslots_changed(response_data) {
    var resource_id;
    var mode;
    var dates;
    var changed_event;
    if (!response_data || 'function' !== typeof document.dispatchEvent) {
      return;
    }
    resource_id = parseInt(response_data.resource_id, 10) || 0;
    mode = String(response_data.mode || '');
    if (1 > resource_id || ['block', 'unblock'].indexOf(mode) === -1) {
      return;
    }
    dates = Array.isArray(response_data.dates) ? response_data.dates.filter(function (date_value) {
      return /^\d{4}-\d{2}-\d{2}$/.test(String(date_value || ''));
    }).map(function (date_value) {
      return String(date_value);
    }) : [];
    if ('function' === typeof window.CustomEvent) {
      changed_event = new window.CustomEvent('wpbc:availability-timeslots:changed', {
        detail: {
          schema_version: 1,
          resource_id: resource_id,
          mode: mode,
          dates: dates
        }
      });
    } else if (document.createEvent) {
      changed_event = document.createEvent('CustomEvent');
      changed_event.initCustomEvent('wpbc:availability-timeslots:changed', false, false, {
        schema_version: 1,
        resource_id: resource_id,
        mode: mode,
        dates: dates
      });
    }
    if (changed_event) {
      document.dispatchEvent(changed_event);
    }
  }
  function run_command($page, mode) {
    var settings = window.wpbc_availability_timeslots_page || {};
    var labels = settings.i18n || {};
    var payload;
    if (activeSaveRequest && activeSaveRequest.readyState !== 4) {
      return;
    }
    set_mode(mode);
    if (!selectionRanges.length) {
      if (window.wpbc_admin_show_message) {
        wpbc_admin_show_message(labels.select_slots_first || 'Select one or more time ranges first.', 'warning', 3500);
      }
      return;
    }
    payload = get_selection_payload($page);
    if (!settings.ajax_url || !settings.nonce || !payload.length) {
      return;
    }
    if (window.wpbc_admin_show_message_processing) {
      wpbc_admin_show_message_processing('');
    }
    set_timeline_loading($page, true, labels.saving || 'Saving');
    set_action_buttons_busy($page, true);
    activeSaveRequest = $.post(settings.ajax_url, {
      action: 'WPBC_AJX_AVAILABILITY_TIMESLOTS_SAVE',
      nonce: settings.nonce,
      resource_id: get_control($page, 'resource').val(),
      mode: mode,
      intervals: JSON.stringify(payload)
    }).done(function (response) {
      if (response && response.success) {
        dispatch_availability_timeslots_changed(response.data || {});
        if (window.wpbc_admin_show_message) {
          wpbc_admin_show_message('block' === mode ? labels.block_success || 'Selected time ranges have been blocked.' : labels.unblock_success || 'Selected time ranges have been unblocked.', 'success', 5000);
        }
        clear_selection($page);
        load_blocked_intervals($page);
      } else if (window.wpbc_admin_show_message) {
        wpbc_admin_show_message(labels.save_error || 'Unable to save time-slot availability.', 'error', 5000);
      }
    }).fail(function () {
      if (window.wpbc_admin_show_message) {
        wpbc_admin_show_message(labels.save_error || 'Unable to save time-slot availability.', 'error', 5000);
      }
    }).always(function () {
      activeSaveRequest = null;
      set_action_buttons_busy($page, false);
      if (!activeLoadRequest || activeLoadRequest.readyState === 4) {
        set_timeline_loading($page, false, labels.loading || 'Loading');
      }
    });
  }
  function init_date_range_picker($page) {
    var $date = get_control($page, 'date_range');
    var $dateWrap = $date.closest('.wpbc_ts_input_icon');
    var firstDay = 0;
    if (!$.fn.datepick) {
      if (window.console) {
        console.log('WPBC Error. JavaScript library "datepick" was not defined.');
      }
      return;
    }
    if (window._wpbc && 'function' === typeof window._wpbc.get_other_param) {
      firstDay = parseInt(window._wpbc.get_other_param('calendars__first_day'), 10) || 0;
    }
    if ($date.hasClass($.datepick.markerClassName)) {
      try {
        $date.datepick('destroy');
      } catch (error) {}
    }
    $date.datepick({
      beforeShowDay: function () {
        return [true, 'date_available'];
      },
      onSelect: function (stringDates, jsDatesArr) {
        apply_date_range_selection($page, parse_datepick_selection(stringDates, jsDatesArr));
      },
      onClose: function () {
        window.setTimeout(function () {
          sync_date_range_from_input($page);
        }, 0);
      },
      showOn: 'none',
      showAnim: 'show',
      duration: '',
      rangeSelect: true,
      multiSelect: 0,
      numberOfMonths: 1,
      stepMonths: 1,
      prevText: '&lsaquo;',
      nextText: '&rsaquo;',
      dateFormat: 'M d, yy',
      changeMonth: false,
      changeYear: false,
      minDate: null,
      maxDate: null,
      showStatus: false,
      multiSeparator: ', ',
      closeAtTop: null,
      firstDay: firstDay,
      gotoCurrent: false,
      hideIfNoPrevNext: true,
      useThemeRoller: false,
      mandatory: true
    });
    function show_date_range_picker() {
      var input = $date.get(0);
      if (!input || !$.datepick || !$.datepick._showDatepick || !$date.hasClass($.datepick.markerClassName)) {
        return;
      }
      if ($.datepick._lastInput === input && !$.datepick._datepickerShowing) {
        $.datepick._lastInput = null;
      }
      if ($.datepick._lastInput === input && $.datepick._datepickerShowing) {
        return;
      }
      $.datepick._showDatepick(input);
      $('#datepick-div, .datepick-popup').css('z-index', 1000010);
    }
    $date.off('click.wpbc_ts_date_range_open focus.wpbc_ts_date_range_open keydown.wpbc_ts_date_range_open').on('click.wpbc_ts_date_range_open focus.wpbc_ts_date_range_open keydown.wpbc_ts_date_range_open', function (event) {
      if ('keydown' === event.type) {
        if ('Enter' !== event.key && ' ' !== event.key && 13 !== event.which && 32 !== event.which) {
          return;
        }
        event.preventDefault();
      }
      show_date_range_picker();
    });
    $dateWrap.off('mousedown.wpbc_ts_date_range_open click.wpbc_ts_date_range_open').on('mousedown.wpbc_ts_date_range_open', function (event) {
      event.stopPropagation();
    }).on('click.wpbc_ts_date_range_open', function (event) {
      if (event.target !== $date.get(0)) {
        event.preventDefault();
      }
      $date.trigger('focus');
      show_date_range_picker();
    });
    $date.on('change input', function () {
      sync_date_range_from_input($page);
    });
  }
  function init_rightbar_tabs() {
    $(document).on('click', '.wpbc_ts_rightbar_tabs [role="tab"]', function (event) {
      var $tab = $(this);
      var panelId = $tab.attr('aria-controls');
      var $panel = $('#' + panelId);
      var $tablist = $tab.closest('[role="tablist"]');
      if (!$panel.length) {
        return;
      }
      event.preventDefault();
      $tablist.find('[role="tab"]').attr('aria-selected', 'false');
      $tab.attr('aria-selected', 'true');
      $('.wpbc_ts_rightbar_panels .wpbc_bfb__palette_panel').attr('hidden', 'hidden').attr('aria-hidden', 'true');
      $panel.each(function () {
        this.hidden = false;
        this.removeAttribute('hidden');
      }).attr('aria-hidden', 'false');
    });
  }
  function init_time_slots_page(context, force) {
    var $context = context ? $(context) : $(document);
    var $pages = $context.is('.wpbc_ts_page') ? $context : $context.find('.wpbc_ts_page');
    if (!$pages.length) {
      return;
    }
    if (!force) {
      $pages = $pages.filter(function () {
        return '0' !== $(this).attr('data-wpbc-ts-auto-init');
      });
    }
    $pages.each(function () {
      init_time_slots_component($(this));
    });
  }
  function init_time_slots_component($page) {
    var $grid;
    var isDragging = false;
    var dragStartMinute = 0;
    var dragStartRow = null;
    var dragSelectionId = '';
    var resizeMode = '';
    if ($page.attr('data-wpbc-ts-initialized')) {
      return;
    }
    $page.attr('data-wpbc-ts-initialized', '1');
    cache_row_templates($page);
    $grid = $page.find('.wpbc_ts_grid');
    render_axis($grid);
    position_bars($grid);
    init_date_range_picker($page);
    load_blocked_intervals($page);
    set_mode(currentMode);
    sync_slot_step_controls($page, get_grid_config($grid).step);
    sync_zoom_controls($page, get_grid_config($grid).step);
    sync_visible_time_controls($page, get_grid_config($grid).start, get_grid_config($grid).end);
    bind_floating_header($page);
    $page.on('change', '[data-wpbc-ts-control="slot_step"], #wpbc_ts_slot_step', function () {
      set_step($page, parseInt($(this).val(), 10));
    });
    $(document).on('change', '#wpbc_ts_side_slot_step', function () {
      set_step($page, parseInt($(this).val(), 10));
    });
    $page.on('change', '[data-wpbc-ts-control="resource"], #wpbc_ts_resource', function () {
      load_blocked_intervals($page);
    });
    $page.on('input change', '[data-wpbc-ts-control="zoom"], #wpbc_ts_zoom', function () {
      var index = parseInt($(this).val(), 10);
      set_step($page, zoomSteps[index] || 15);
    });
    $(document).on('input change', '#wpbc_ts_side_zoom', function () {
      var index = parseInt($(this).val(), 10);
      set_step($page, zoomSteps[index] || 15);
    });
    $page.on('click', '[data-wpbc-ts-zoom]', function () {
      var $zoom = get_control($page, 'zoom');
      var value = parseInt($zoom.val(), 10);
      value += 'in' === $(this).attr('data-wpbc-ts-zoom') ? 1 : -1;
      value = clamp(value, 0, zoomSteps.length - 1);
      $zoom.val(String(value)).trigger('change');
    });
    $(document).on('click', '.wpbc_ts_rightbar_panels [data-wpbc-ts-zoom]', function () {
      var $zoom = $('#wpbc_ts_side_zoom');
      var value = parseInt($zoom.val(), 10);
      value += 'in' === $(this).attr('data-wpbc-ts-zoom') ? 1 : -1;
      value = clamp(value, 0, zoomSteps.length - 1);
      $zoom.val(String(value)).trigger('change');
    });
    $page.on('change', '[data-wpbc-ts-control="day_start"], [data-wpbc-ts-control="day_end"], #wpbc_ts_day_start, #wpbc_ts_day_end', function () {
      set_visible_time_range($page, get_control($page, 'day_start').val(), get_control($page, 'day_end').val());
    });
    $(document).on('change', '#wpbc_ts_side_start, #wpbc_ts_side_end', function () {
      set_visible_time_range($page, $('#wpbc_ts_side_start').val(), $('#wpbc_ts_side_end').val());
    });
    $page.on('input change', '[data-wpbc-ts-control="day_start_slider"], [data-wpbc-ts-control="day_end_slider"], #wpbc_ts_day_start_slider, #wpbc_ts_day_end_slider', function () {
      set_visible_time_range($page, get_control($page, 'day_start_slider').val(), get_control($page, 'day_end_slider').val());
    });
    $(document).on('input change', '#wpbc_ts_side_start_slider, #wpbc_ts_side_end_slider', function () {
      set_visible_time_range($page, $('#wpbc_ts_side_start_slider').val(), $('#wpbc_ts_side_end_slider').val());
    });
    $page.on('click', '[data-wpbc-ts-command]', function (event) {
      event.preventDefault();
      run_command($page, $(this).attr('data-wpbc-ts-command'));
    });
    $page.on('click', '[data-wpbc-ts-range-shift]', function (event) {
      event.preventDefault();
      shift_date_range($page, $(this).attr('data-wpbc-ts-range-shift'));
    });
    $page.on('click', '[data-wpbc-ts-create-booking]', function (event) {
      event.preventDefault();
      create_booking_from_active_selection($page);
    });
    $page.closest('.modal').off('click.wpbc_ts_create_booking').on('click.wpbc_ts_create_booking', '[data-wpbc-ts-create-booking]', function (event) {
      event.preventDefault();
      create_booking_from_active_selection($page);
    });
    $page.closest('.modal').off('click.wpbc_ts_footer_command').on('click.wpbc_ts_footer_command', '[data-wpbc-ts-command]', function (event) {
      event.preventDefault();
      run_command($page, $(this).attr('data-wpbc-ts-command'));
    });
    $page.closest('.modal').off('click.wpbc_ts_footer_clear').on('click.wpbc_ts_footer_clear', '.wpbc_ts_clear_selection', function (event) {
      event.preventDefault();
      clear_selection($page);
    });
    $page.on('click', '.wpbc_ts_bar_booked', function (event) {
      handle_booked_bar_click($page, event);
    });
    $(document).off('click.wpbc_ts_rightbar_command').on('click.wpbc_ts_rightbar_command', '.wpbc_ts_rightbar_panels [data-wpbc-ts-command]', function (event) {
      event.preventDefault();
      run_command($page, $(this).attr('data-wpbc-ts-command'));
    });
    $(document).off('click.wpbc_ts_rightbar_range_shift').on('click.wpbc_ts_rightbar_range_shift', '.wpbc_ts_rightbar_panels [data-wpbc-ts-range-shift]', function (event) {
      event.preventDefault();
      shift_date_range($page, $(this).attr('data-wpbc-ts-range-shift'));
    });
    $page.on('mousedown touchstart', '.wpbc_ts_handle', function (event) {
      var $selection = $(this).closest('.wpbc_ts_selection');
      var $lane = $selection.closest('.wpbc_ts_lane');
      isDragging = true;
      resizeMode = $(this).hasClass('wpbc_ts_handle_start') ? 'start' : 'end';
      activeSelectionId = $selection.attr('data-wpbc-ts-selection-id');
      dragSelectionId = activeSelectionId;
      dragStartRow = $lane.closest('.wpbc_ts_row').attr('data-wpbc-ts-row');
      dragStartMinute = minute_from_pointer(event, $lane);
      render_selections($page);
      event.preventDefault();
      event.stopPropagation();
    });
    $page.on('mousedown touchstart', '.wpbc_ts_selection:not(.wpbc_ts_selection_template)', function (event) {
      if ($(event.target).closest('.wpbc_ts_handle').length) {
        return;
      }
      activeSelectionId = $(this).attr('data-wpbc-ts-selection-id');
      render_selections($page);
      event.stopPropagation();
    });
    $page.on('mousedown touchstart', '.wpbc_ts_lane', function (event) {
      var $lane = $(this);
      var $barTarget = $(event.target).closest('.wpbc_ts_bar');
      var step;
      if ($(event.target).closest('.wpbc_ts_selection:not(.wpbc_ts_selection_template)').length) {
        return;
      }
      if ($barTarget.length && !is_bar_selectable_for_time_action($barTarget)) {
        return;
      }
      isDragging = true;
      resizeMode = '';
      dragStartRow = $lane.closest('.wpbc_ts_row').attr('data-wpbc-ts-row');
      dragStartMinute = minute_from_pointer(event, $lane);
      step = get_grid_config($grid).step;
      dragSelectionId = create_selection($page, [dragStartRow], dragStartMinute, dragStartMinute + step).id;
      show_live_tip($page, event);
      event.preventDefault();
    });
    $(document).on('mousemove.wpbc_ts touchmove.wpbc_ts', function (event) {
      var currentRow;
      var rows;
      var $lane;
      var minute;
      var item;
      if (!isDragging) {
        return;
      }
      item = get_selection_by_id(dragSelectionId);
      if (!item) {
        return;
      }
      currentRow = row_from_pointer($page, event) || dragStartRow;
      rows = get_rows_between($page, dragStartRow, currentRow);
      $lane = $page.find('.wpbc_ts_row[data-wpbc-ts-row="' + dragStartRow + '"] .wpbc_ts_lane');
      minute = minute_from_pointer(event, $lane);
      if ('start' === resizeMode) {
        update_selection($page, item.id, item.rows, minute, item.end);
      } else if ('end' === resizeMode) {
        update_selection($page, item.id, item.rows, item.start, minute);
      } else {
        update_selection($page, item.id, rows, dragStartMinute, minute);
      }
      dragSelectionId = activeSelectionId;
      show_live_tip($page, event);
      event.preventDefault();
    });
    $(document).on('mouseup.wpbc_ts touchend.wpbc_ts', function () {
      isDragging = false;
      resizeMode = '';
      dragSelectionId = '';
      hide_live_tip($page);
    });
    $page.on('click', '.wpbc_ts_clear_selection', function (event) {
      event.preventDefault();
      clear_selection($page);
    });
    $(document).off('click.wpbc_ts_rightbar_clear').on('click.wpbc_ts_rightbar_clear', '.wpbc_ts_rightbar_panels .wpbc_ts_clear_selection', function (event) {
      event.preventDefault();
      clear_selection($page);
    });
  }
  window.wpbc_availability_timeslots_init = function (context) {
    init_time_slots_page(context || document, true);
  };
  window.wpbc_availability_timeslots_set_context = set_time_slots_context;
  $(function () {
    init_rightbar_tabs();
    init_time_slots_page(document, false);
    $(document).on('wpbc_availability_timeslots_init', function (event, context) {
      init_time_slots_page(context || document, true);
    });
  });
})(jQuery);
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaW5jbHVkZXMvcGFnZS1hdmFpbGFiaWxpdHktdGltZXNsb3RzL19vdXQvYXZhaWxhYmlsaXR5X3RpbWVzbG90c19wYWdlLmpzIiwibmFtZXMiOlsiJCIsInpvb21TdGVwcyIsImN1cnJlbnRNb2RlIiwic2VsZWN0aW9uUmFuZ2VzIiwiYWN0aXZlU2VsZWN0aW9uSWQiLCJyb3dUZW1wbGF0ZXMiLCJuZXh0U2VsZWN0aW9uSWQiLCJuZXh0VG9vbHRpcFNjb3BlSWQiLCJhY3RpdmVMb2FkUmVxdWVzdCIsImFjdGl2ZUxvYWRSZXF1ZXN0SWQiLCJhY3RpdmVTYXZlUmVxdWVzdCIsInBhZF8yIiwidmFsdWUiLCJ0cmltX3RleHQiLCJTdHJpbmciLCJyZXBsYWNlIiwibWludXRlc190b190aW1lIiwibWludXRlcyIsImhvdXJzIiwiTWF0aCIsImZsb29yIiwibWlucyIsImNsYW1wIiwibWluIiwibWF4Iiwic25hcF9taW51dGUiLCJtaW51dGUiLCJzdGVwIiwicm91bmQiLCJnZXRfZ3JpZF9jb25maWciLCIkZ3JpZCIsInN0YXJ0IiwicGFyc2VJbnQiLCJhdHRyIiwiZW5kIiwiZ2V0X2NvbnRyb2wiLCIkcGFnZSIsIm5hbWUiLCIkY29udHJvbCIsImZpbmQiLCJmaXJzdCIsImxlbmd0aCIsInBlcmNlbnRfZm9yX21pbnV0ZSIsImNvbmZpZyIsIm5vcm1hbGl6ZV9zZWxlY3Rpb25fcmFuZ2UiLCJnZXRfc2VsZWN0aW9uX2J5X2lkIiwic2VsZWN0aW9uSWQiLCJmb3VuZCIsImVhY2giLCJpbmRleCIsIml0ZW0iLCJpZCIsInJlbmRlcl9heGlzIiwiJGF4aXMiLCJodG1sIiwic2xvdENvdW50IiwidmlzaWJsZUhvdXJzIiwiYXhpc0ZvbnRTaXplIiwiYXhpc0ZvbnRXZWlnaHQiLCJmaXJzdEhvdXIiLCJjZWlsIiwiY3NzIiwicmVmcmVzaF9mbG9hdGluZ19oZWFkZXIiLCJjbG9zZXN0IiwicG9zaXRpb25fYmFycyIsIiRiYXIiLCJ2aXNpYmxlU3RhcnQiLCJ2aXNpYmxlRW5kIiwibGVmdCIsIndpZHRoIiwiaGlkZSIsInNob3ciLCJyZW5kZXJfdGltZWxpbmVfYmFycyIsImJhcnMiLCJzZXR0aW5ncyIsIndpbmRvdyIsIndwYmNfYXZhaWxhYmlsaXR5X3RpbWVzbG90c19wYWdlIiwibGFiZWxzIiwiaTE4biIsInJlbW92ZSIsImRhdGUiLCJyZXNvdXJjZXMiLCIkcm93IiwicmVzb3VyY2VJZCIsInJlc291cmNlQmFycyIsImludGVydmFsIiwidHlwZSIsImljb24iLCJ0b29sdGlwIiwiJGljb25XcmFwIiwiYm9va2luZ191cmwiLCJib29raW5nX2lkIiwib3Blbl9ib29raW5nIiwicnVsZV91cmwiLCJydWxlX3NvdXJjZSIsInNvdXJjZV90eXBlIiwib3Blbl9hdmFpbGFiaWxpdHlfcnVsZSIsInN0YXR1c190aXRsZSIsImFkZENsYXNzIiwic3RhcnRfbWludXRlIiwiZW5kX21pbnV0ZSIsInVuYXZhaWxhYmxlX3RpbWVzbG90X2lkIiwiZWRpdGFibGUiLCJhcHBlbmQiLCJyZWZyZXNoX2Jhcl90b29sdGlwcyIsImxvYWRfYmxvY2tlZF9pbnRlcnZhbHMiLCIkZGF0ZVJhbmdlIiwicmVxdWVzdElkIiwiYWpheF91cmwiLCJyZWFkeVN0YXRlIiwiYWJvcnQiLCJzZXRfdGltZWxpbmVfbG9hZGluZyIsImxvYWRpbmciLCJwb3N0IiwiYWN0aW9uIiwibm9uY2UiLCJyZXNvdXJjZV9pZCIsInZhbCIsImRhdGVfc3RhcnQiLCJkYXRlX2VuZCIsImRvbmUiLCJyZXNwb25zZSIsInN1Y2Nlc3MiLCJkYXRhIiwiZmFpbCIsInhociIsInRleHRTdGF0dXMiLCJ3cGJjX2FkbWluX3Nob3dfbWVzc2FnZSIsInNhdmVfZXJyb3IiLCJhbHdheXMiLCJnZXRfcm93c19iZXR3ZWVuIiwic3RhcnRSb3ciLCJlbmRSb3ciLCJzdGFydEluZGV4IiwiZW5kSW5kZXgiLCJyb3dzIiwiaSIsInB1c2giLCJyb3dfbGFiZWwiLCJyb3dJZCIsInRleHQiLCJlc2NhcGVfaHRtbCIsInBvc2l0aW9uX2xvYWRpbmdfb3ZlcmxheSIsIiRjYXJkIiwiY2FyZCIsImdldCIsIiRvdmVybGF5IiwiY2xpZW50V2lkdGgiLCJoZWlnaHQiLCJjbGllbnRIZWlnaHQiLCJ0cmFuc2Zvcm0iLCJzY3JvbGxMZWZ0Iiwic2Nyb2xsVG9wIiwiaXNMb2FkaW5nIiwibGFiZWwiLCJ0b2dnbGVDbGFzcyIsIm9mZiIsIm9uIiwic2V0X2FjdGlvbl9idXR0b25zX2J1c3kiLCJpc0J1c3kiLCIkc2NvcGUiLCJhZGQiLCJpc19mdWxsX3BhZ2VfY29tcG9uZW50IiwiaGFzQ2xhc3MiLCJnZXRfZmxvYXRpbmdfaGVhZGVyX25hbWVzcGFjZSIsImdldF90b3BfbmF2X2JvdHRvbSIsIiR0b3BOYXYiLCJyZWN0IiwiZ2V0Qm91bmRpbmdDbGllbnRSZWN0IiwiYm90dG9tIiwiZW5zdXJlX2Zsb2F0aW5nX2hlYWRlciIsIiRmbG9hdGluZyIsImNoaWxkcmVuIiwiJGhlYWRlciIsImFwcGVuZFRvIiwiY2xvbmUiLCJzeW5jX2Zsb2F0aW5nX2hlYWRlciIsImNhcmRSZWN0IiwiaGVhZGVyUmVjdCIsInRvcE9mZnNldCIsInNob3VsZFNob3ciLCJyZW1vdmVDbGFzcyIsInRvcCIsIm91dGVyV2lkdGgiLCJlbXB0eSIsImJpbmRfZmxvYXRpbmdfaGVhZGVyIiwibmFtZXNwYWNlIiwiZG9jdW1lbnQiLCJzZXRUaW1lb3V0IiwiJHRvb2x0aXBTY29wZSIsInRvb2x0aXBTY29wZUlkIiwiZGlkSW5pdGlhbGl6ZVRvb2x0aXBzIiwiX3RpcHB5IiwiZGVzdHJveSIsIndwYmNfZGVmaW5lX3RpcHB5X3Rvb2x0aXBzIiwiaXNfYm9va2luZ19saXN0aW5nX3NlYXJjaF9hdmFpbGFibGUiLCJ3cGJjX2FqeF9ib29raW5nX3NlbmRfc2VhcmNoX3JlcXVlc3Rfd2l0aF9wYXJhbXMiLCJ3cGJjX2FqeF9ib29raW5nX2xpc3RpbmciLCJjbG9zZV90aW1lX3Nsb3RzX3BvcHVwIiwiYWZ0ZXJDbG9zZSIsIiRtb2RhbCIsImlzQ2FsbGJhY2tEb25lIiwicnVuX2NhbGxiYWNrIiwiaXMiLCJvbmUiLCJ3cGJjX215X21vZGFsIiwibW9kYWwiLCJ0cmlnZ2VyIiwic2VhcmNoX2Jvb2tpbmdfaW5fY3VycmVudF9saXN0aW5nIiwiYm9va2luZ0lkIiwia2V5d29yZCIsImhhbmRsZV9ib29rZWRfYmFyX2NsaWNrIiwiZXZlbnQiLCJjdXJyZW50VGFyZ2V0IiwiJGxpbmsiLCJ0YXJnZXQiLCJib29raW5nVXJsIiwicHJldmVudERlZmF1bHQiLCJzdG9wUHJvcGFnYXRpb24iLCJsb2NhdGlvbiIsImhyZWYiLCJ1bmlxdWVfZGF0ZXNfZnJvbV9zZWxlY3Rpb25zIiwiZGF0ZXMiLCJyb3dJbmRleCIsIk9iamVjdCIsImtleXMiLCJnZXRfc2VsZWN0aW9uX3BheWxvYWQiLCJwYXlsb2FkIiwic3RhcnRfc2Vjb25kIiwiZW5kX3NlY29uZCIsInNvcnQiLCJhIiwiYiIsImdldF9zZWxlY3Rpb25fZGF0ZXMiLCJzZWVuIiwiZ2V0X2FjdGl2ZV9ib29raW5nX3NlbGVjdGlvbl9jb250ZXh0Iiwic2VsZWN0ZWRfZGF0ZSIsInNlbGVjdGVkX2RhdGVzIiwiam9pbiIsInNlbGVjdGVkX3RpbWUiLCJjcmVhdGVfYm9va2luZ19mcm9tX2FjdGl2ZV9zZWxlY3Rpb24iLCJjb250ZXh0IiwiJGFkZEJvb2tpbmdNb2RhbCIsInNlbGVjdF9vbmVfc2xvdF9mb3JfYm9va2luZyIsIndwYmNfYm9vX2xpc3RpbmdfX2NsaWNrX19hZGRfYm9va2luZ19tb2RhbCIsImFkZF9ib29raW5nX21vZGFsX21pc3NpbmciLCJtb2RlIiwiYm9va2luZ19mb3JtIiwidGltZV9vdmVycmlkZV9lbmFibGVkIiwidGltZV9vdmVycmlkZV9zb3VyY2UiLCJ0aW1lX292ZXJyaWRlX3N0YXJ0IiwidGltZV9vdmVycmlkZV9lbmQiLCJjbG9uZV9kYXRlIiwiRGF0ZSIsImdldEZ1bGxZZWFyIiwiZ2V0TW9udGgiLCJnZXREYXRlIiwiYWRkX2RheXMiLCJkYXlzIiwibmV4dCIsInNldERhdGUiLCJmb3JtYXRfaXNvX2RhdGUiLCJmb3JtYXRfcm93X2RhdGUiLCJtb250aHMiLCJnZXREYXkiLCJmb3JtYXRfZGF0ZV9yYW5nZV9kaXNwbGF5Iiwic3RhcnREYXRlIiwiZW5kRGF0ZSIsImRhdGVwaWNrIiwiZm9ybWF0RGF0ZSIsImNhY2hlX3Jvd190ZW1wbGF0ZXMiLCJ0b0FycmF5Iiwicm93IiwiZW5zdXJlX3Jvd19jb3VudCIsImNvdW50IiwiJHJvd3NXcmFwIiwiJHJvd3MiLCIkY2xvbmUiLCJzbGljZSIsInVwZGF0ZV9yb3dzX2Zvcl9kYXRlX3JhbmdlIiwiZGF5TXMiLCJkYXlzQ291bnQiLCJnZXRUaW1lIiwicm93RGF0ZSIsImdyZXAiLCJjYW5vbmljYWxpemVfc2VsZWN0aW9ucyIsInJlbmRlcl9zZWxlY3Rpb25zIiwicGFyc2VfZGF0ZXBpY2tfc2VsZWN0aW9uIiwic3RyaW5nRGF0ZXMiLCJqc0RhdGVzQXJyIiwicGFydHMiLCJBcnJheSIsImlzQXJyYXkiLCJyYW5nZSIsIm11bHRpcGxlIiwiaXNOYU4iLCJzcGxpdCIsInBhcnNlX2RhdGVfdGV4dCIsImdldF9kYXRlcGlja19zZWxlY3RlZF9yYW5nZSIsIiRkYXRlIiwiaW5zdCIsIl9nZXRJbnN0IiwiX2dldERhdGUiLCJhcHBseV9kYXRlX3JhbmdlX3NlbGVjdGlvbiIsIm9wdGlvbnMiLCJzdGFydElzbyIsImVuZElzbyIsImN1cnJlbnRLZXkiLCJuZXh0S2V5IiwiZm9yY2VfcmVsb2FkIiwic3luY19kYXRlX3JhbmdlX2Zyb21faW5wdXQiLCJnZXRfZGF0ZV9yYW5nZV9mcm9tX2RhdGFfYXR0cnMiLCJnZXRfY3VycmVudF9kYXRlX3JhbmdlIiwic2hpZnRfZGF0ZV9yYW5nZSIsImRpcmVjdGlvbiIsInNoaWZ0IiwiY2xlYXJfc2VsZWN0aW9uIiwicGFyc2VkIiwic3FsTWF0Y2giLCJtYXRjaCIsInBhcnNlRGF0ZSIsImVycm9yIiwic2V0X3RpbWVfc2xvdHNfY29udGV4dCIsIiRjb250ZXh0IiwicmVzb3VyY2VDaGFuZ2VkIiwicmFuZ2VDaGFuZ2VkIiwiaW5pdF90aW1lX3Nsb3RzX3BhZ2UiLCJyb3dfZnJvbV9wb2ludGVyIiwib3JpZ2luYWwiLCJvcmlnaW5hbEV2ZW50IiwicG9pbnQiLCJ0b3VjaGVzIiwiZWwiLCJlbGVtZW50RnJvbVBvaW50IiwiY2xpZW50WCIsImNsaWVudFkiLCJjb250YWlucyIsIm1pbnV0ZV9mcm9tX3BvaW50ZXIiLCIkbGFuZSIsInJhdGlvIiwiY3JlYXRlX3NlbGVjdGlvbiIsInVwZGF0ZV9zZWxlY3Rpb24iLCJwcmVmZXJyZWRBY3RpdmVJZCIsImludGVydmFscyIsIm1lcmdlZCIsImdyb3VwcyIsIm5ld0FjdGl2ZUlkIiwiYWN0aXZlIiwibGFzdCIsImxhc3RSb3ciLCJtYXAiLCIkdGVtcGxhdGUiLCIkc2VsZWN0aW9uIiwiaGlkZGVuIiwicmVtb3ZlQXR0cmlidXRlIiwidXBkYXRlX3N1bW1hcnkiLCJkYXRlc0NvdW50IiwiZGF0ZVRleHQiLCJ0aW1lVGV4dCIsImRldGFpbHMiLCJkZXRhaWxzSHRtbCIsInRpbWVMYWJlbCIsInNob3dfbGl2ZV90aXAiLCIkdGlwIiwicGFnZVgiLCJwYWdlWSIsImhpZGVfbGl2ZV90aXAiLCJzeW5jX3Nsb3Rfc3RlcF9jb250cm9scyIsInN5bmNfem9vbV9jb250cm9scyIsImluZGV4T2YiLCJzZXRfc3RlcCIsInN5bmNfdmlzaWJsZV90aW1lX2NvbnRyb2xzIiwic2V0X3Zpc2libGVfdGltZV9yYW5nZSIsImFjdGl2ZUVsZW1lbnQiLCJzZXRfbW9kZSIsImlzX2Jhcl9zZWxlY3RhYmxlX2Zvcl90aW1lX2FjdGlvbiIsImRpc3BhdGNoX2F2YWlsYWJpbGl0eV90aW1lc2xvdHNfY2hhbmdlZCIsInJlc3BvbnNlX2RhdGEiLCJjaGFuZ2VkX2V2ZW50IiwiZGlzcGF0Y2hFdmVudCIsImZpbHRlciIsImRhdGVfdmFsdWUiLCJ0ZXN0IiwiQ3VzdG9tRXZlbnQiLCJkZXRhaWwiLCJzY2hlbWFfdmVyc2lvbiIsImNyZWF0ZUV2ZW50IiwiaW5pdEN1c3RvbUV2ZW50IiwicnVuX2NvbW1hbmQiLCJzZWxlY3Rfc2xvdHNfZmlyc3QiLCJ3cGJjX2FkbWluX3Nob3dfbWVzc2FnZV9wcm9jZXNzaW5nIiwic2F2aW5nIiwiSlNPTiIsInN0cmluZ2lmeSIsImJsb2NrX3N1Y2Nlc3MiLCJ1bmJsb2NrX3N1Y2Nlc3MiLCJpbml0X2RhdGVfcmFuZ2VfcGlja2VyIiwiJGRhdGVXcmFwIiwiZmlyc3REYXkiLCJmbiIsImNvbnNvbGUiLCJsb2ciLCJfd3BiYyIsImdldF9vdGhlcl9wYXJhbSIsIm1hcmtlckNsYXNzTmFtZSIsImJlZm9yZVNob3dEYXkiLCJvblNlbGVjdCIsIm9uQ2xvc2UiLCJzaG93T24iLCJzaG93QW5pbSIsImR1cmF0aW9uIiwicmFuZ2VTZWxlY3QiLCJtdWx0aVNlbGVjdCIsIm51bWJlck9mTW9udGhzIiwic3RlcE1vbnRocyIsInByZXZUZXh0IiwibmV4dFRleHQiLCJkYXRlRm9ybWF0IiwiY2hhbmdlTW9udGgiLCJjaGFuZ2VZZWFyIiwibWluRGF0ZSIsIm1heERhdGUiLCJzaG93U3RhdHVzIiwibXVsdGlTZXBhcmF0b3IiLCJjbG9zZUF0VG9wIiwiZ290b0N1cnJlbnQiLCJoaWRlSWZOb1ByZXZOZXh0IiwidXNlVGhlbWVSb2xsZXIiLCJtYW5kYXRvcnkiLCJzaG93X2RhdGVfcmFuZ2VfcGlja2VyIiwiaW5wdXQiLCJfc2hvd0RhdGVwaWNrIiwiX2xhc3RJbnB1dCIsIl9kYXRlcGlja2VyU2hvd2luZyIsImtleSIsIndoaWNoIiwiaW5pdF9yaWdodGJhcl90YWJzIiwiJHRhYiIsInBhbmVsSWQiLCIkcGFuZWwiLCIkdGFibGlzdCIsImZvcmNlIiwiJHBhZ2VzIiwiaW5pdF90aW1lX3Nsb3RzX2NvbXBvbmVudCIsImlzRHJhZ2dpbmciLCJkcmFnU3RhcnRNaW51dGUiLCJkcmFnU3RhcnRSb3ciLCJkcmFnU2VsZWN0aW9uSWQiLCJyZXNpemVNb2RlIiwiJHpvb20iLCIkYmFyVGFyZ2V0IiwiY3VycmVudFJvdyIsIndwYmNfYXZhaWxhYmlsaXR5X3RpbWVzbG90c19pbml0Iiwid3BiY19hdmFpbGFiaWxpdHlfdGltZXNsb3RzX3NldF9jb250ZXh0IiwialF1ZXJ5Il0sInNvdXJjZXMiOlsiaW5jbHVkZXMvcGFnZS1hdmFpbGFiaWxpdHktdGltZXNsb3RzL19zcmMvYXZhaWxhYmlsaXR5X3RpbWVzbG90c19wYWdlLmpzIl0sInNvdXJjZXNDb250ZW50IjpbIi8qKlxyXG4gKiBUaW1lIFNsb3RzIEF2YWlsYWJpbGl0eSBVSS5cclxuICovXHJcbiggZnVuY3Rpb24gKCAkICkge1xyXG5cdCd1c2Ugc3RyaWN0JztcclxuXHJcblx0dmFyIHpvb21TdGVwcyA9IFsgNjAsIDMwLCAxNSwgMTAsIDUgXTtcclxuXHR2YXIgY3VycmVudE1vZGUgPSAnYmxvY2snO1xyXG5cdHZhciBzZWxlY3Rpb25SYW5nZXMgPSBbXTtcclxuXHR2YXIgYWN0aXZlU2VsZWN0aW9uSWQgPSAnJztcclxuXHR2YXIgcm93VGVtcGxhdGVzID0gW107XHJcblx0dmFyIG5leHRTZWxlY3Rpb25JZCA9IDE7XHJcblx0dmFyIG5leHRUb29sdGlwU2NvcGVJZCA9IDE7XHJcblx0dmFyIGFjdGl2ZUxvYWRSZXF1ZXN0ID0gbnVsbDtcclxuXHR2YXIgYWN0aXZlTG9hZFJlcXVlc3RJZCA9IDA7XHJcblx0dmFyIGFjdGl2ZVNhdmVSZXF1ZXN0ID0gbnVsbDtcclxuXHJcblx0ZnVuY3Rpb24gcGFkXzIoIHZhbHVlICkge1xyXG5cdFx0cmV0dXJuICggdmFsdWUgPCAxMCA/ICcwJyA6ICcnICkgKyB2YWx1ZTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHRyaW1fdGV4dCggdmFsdWUgKSB7XHJcblx0XHRyZXR1cm4gU3RyaW5nKCB2YWx1ZSB8fCAnJyApLnJlcGxhY2UoIC9eXFxzK3xcXHMrJC9nLCAnJyApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gbWludXRlc190b190aW1lKCBtaW51dGVzICkge1xyXG5cdFx0dmFyIGhvdXJzID0gTWF0aC5mbG9vciggbWludXRlcyAvIDYwICk7XHJcblx0XHR2YXIgbWlucyA9IG1pbnV0ZXMgJSA2MDtcclxuXHRcdHJldHVybiBwYWRfMiggaG91cnMgKSArICc6JyArIHBhZF8yKCBtaW5zICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBjbGFtcCggdmFsdWUsIG1pbiwgbWF4ICkge1xyXG5cdFx0cmV0dXJuIE1hdGgubWF4KCBtaW4sIE1hdGgubWluKCBtYXgsIHZhbHVlICkgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHNuYXBfbWludXRlKCBtaW51dGUsIHN0ZXAgKSB7XHJcblx0XHRyZXR1cm4gTWF0aC5yb3VuZCggbWludXRlIC8gc3RlcCApICogc3RlcDtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF9ncmlkX2NvbmZpZyggJGdyaWQgKSB7XHJcblx0XHRyZXR1cm4ge1xyXG5cdFx0XHRzdGFydDogcGFyc2VJbnQoICRncmlkLmF0dHIoICdkYXRhLXdwYmMtdHMtc3RhcnQnICksIDEwICkgfHwgMCxcclxuXHRcdFx0ZW5kOiBwYXJzZUludCggJGdyaWQuYXR0ciggJ2RhdGEtd3BiYy10cy1lbmQnICksIDEwICkgfHwgMTQ0MCxcclxuXHRcdFx0c3RlcDogcGFyc2VJbnQoICRncmlkLmF0dHIoICdkYXRhLXdwYmMtdHMtc3RlcCcgKSwgMTAgKSB8fCAxNVxyXG5cdFx0fTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF9jb250cm9sKCAkcGFnZSwgbmFtZSApIHtcclxuXHRcdHZhciAkY29udHJvbCA9ICRwYWdlLmZpbmQoICdbZGF0YS13cGJjLXRzLWNvbnRyb2w9XCInICsgbmFtZSArICdcIl0nICkuZmlyc3QoKTtcclxuXHJcblx0XHRpZiAoICEgJGNvbnRyb2wubGVuZ3RoICkge1xyXG5cdFx0XHQkY29udHJvbCA9ICRwYWdlLmZpbmQoICcjd3BiY190c18nICsgbmFtZSApLmZpcnN0KCk7XHJcblx0XHR9XHJcblxyXG5cdFx0cmV0dXJuICRjb250cm9sO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gcGVyY2VudF9mb3JfbWludXRlKCBtaW51dGUsIGNvbmZpZyApIHtcclxuXHRcdHJldHVybiAoICggbWludXRlIC0gY29uZmlnLnN0YXJ0ICkgLyAoIGNvbmZpZy5lbmQgLSBjb25maWcuc3RhcnQgKSApICogMTAwO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gbm9ybWFsaXplX3NlbGVjdGlvbl9yYW5nZSggc3RhcnQsIGVuZCwgY29uZmlnICkge1xyXG5cdFx0c3RhcnQgPSBjbGFtcCggc25hcF9taW51dGUoIHN0YXJ0LCBjb25maWcuc3RlcCApLCBjb25maWcuc3RhcnQsIGNvbmZpZy5lbmQgKTtcclxuXHRcdGVuZCA9IGNsYW1wKCBzbmFwX21pbnV0ZSggZW5kLCBjb25maWcuc3RlcCApLCBjb25maWcuc3RhcnQsIGNvbmZpZy5lbmQgKTtcclxuXHJcblx0XHRpZiAoIHN0YXJ0ID09PSBlbmQgKSB7XHJcblx0XHRcdGVuZCA9IGNsYW1wKCBzdGFydCArIGNvbmZpZy5zdGVwLCBjb25maWcuc3RhcnQsIGNvbmZpZy5lbmQgKTtcclxuXHRcdFx0aWYgKCBzdGFydCA9PT0gZW5kICkge1xyXG5cdFx0XHRcdHN0YXJ0ID0gY2xhbXAoIGVuZCAtIGNvbmZpZy5zdGVwLCBjb25maWcuc3RhcnQsIGNvbmZpZy5lbmQgKTtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cclxuXHRcdHJldHVybiB7XHJcblx0XHRcdHN0YXJ0OiBNYXRoLm1pbiggc3RhcnQsIGVuZCApLFxyXG5cdFx0XHRlbmQ6IE1hdGgubWF4KCBzdGFydCwgZW5kIClcclxuXHRcdH07XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfc2VsZWN0aW9uX2J5X2lkKCBzZWxlY3Rpb25JZCApIHtcclxuXHRcdHZhciBmb3VuZCA9IG51bGw7XHJcblx0XHQkLmVhY2goIHNlbGVjdGlvblJhbmdlcywgZnVuY3Rpb24gKCBpbmRleCwgaXRlbSApIHtcclxuXHRcdFx0aWYgKCBpdGVtLmlkID09PSBzZWxlY3Rpb25JZCApIHtcclxuXHRcdFx0XHRmb3VuZCA9IGl0ZW07XHJcblx0XHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0XHR9XHJcblx0XHRcdHJldHVybiB0cnVlO1xyXG5cdFx0fSApO1xyXG5cdFx0cmV0dXJuIGZvdW5kO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gcmVuZGVyX2F4aXMoICRncmlkICkge1xyXG5cdFx0dmFyIGNvbmZpZyA9IGdldF9ncmlkX2NvbmZpZyggJGdyaWQgKTtcclxuXHRcdHZhciAkYXhpcyA9ICRncmlkLmZpbmQoICcud3BiY190c190aW1lX2F4aXMnICk7XHJcblx0XHR2YXIgaHRtbCA9ICcnO1xyXG5cdFx0dmFyIG1pbnV0ZTtcclxuXHRcdHZhciBzbG90Q291bnQgPSBNYXRoLm1heCggMSwgKCBjb25maWcuZW5kIC0gY29uZmlnLnN0YXJ0ICkgLyBjb25maWcuc3RlcCApO1xyXG5cdFx0dmFyIHZpc2libGVIb3VycyA9IE1hdGgubWF4KCAxLCAoIGNvbmZpZy5lbmQgLSBjb25maWcuc3RhcnQgKSAvIDYwICk7XHJcblx0XHR2YXIgYXhpc0ZvbnRTaXplID0gY2xhbXAoIE1hdGgucm91bmQoIDE2IC0gKCB2aXNpYmxlSG91cnMgKiAwLjI1ICkgKSwgMTAsIDEzICk7XHJcblx0XHR2YXIgYXhpc0ZvbnRXZWlnaHQgPSB2aXNpYmxlSG91cnMgPD0gMTAgPyA1NTAgOiA0MDA7XHJcblx0XHR2YXIgZmlyc3RIb3VyID0gTWF0aC5jZWlsKCBjb25maWcuc3RhcnQgLyA2MCApICogNjA7XHJcblxyXG5cdFx0JGdyaWQuY3NzKCAnLS13cGJjLXRzLXNsb3QtY291bnQnLCBTdHJpbmcoIHNsb3RDb3VudCApICk7XHJcblx0XHQkZ3JpZC5jc3MoICctLXdwYmMtdHMtYXhpcy1sYWJlbC1zaXplJywgYXhpc0ZvbnRTaXplICsgJ3B4JyApO1xyXG5cdFx0JGdyaWQuY3NzKCAnLS13cGJjLXRzLWF4aXMtbGFiZWwtd2VpZ2h0JywgU3RyaW5nKCBheGlzRm9udFdlaWdodCApICk7XHJcblxyXG5cdFx0Zm9yICggbWludXRlID0gZmlyc3RIb3VyOyBtaW51dGUgPD0gY29uZmlnLmVuZDsgbWludXRlICs9IDYwICkge1xyXG5cdFx0XHRodG1sICs9ICc8c3BhbiBjbGFzcz1cIndwYmNfdHNfYXhpc19sYWJlbFwiIHN0eWxlPVwibGVmdDonICsgcGVyY2VudF9mb3JfbWludXRlKCBtaW51dGUsIGNvbmZpZyApICsgJyU7XCI+JyArIG1pbnV0ZXNfdG9fdGltZSggbWludXRlICkgKyAnPC9zcGFuPic7XHJcblx0XHRcdGh0bWwgKz0gJzxzcGFuIGNsYXNzPVwid3BiY190c19heGlzX3RpY2tcIiBzdHlsZT1cImxlZnQ6JyArIHBlcmNlbnRfZm9yX21pbnV0ZSggbWludXRlLCBjb25maWcgKSArICclO1wiPjwvc3Bhbj4nO1xyXG5cdFx0XHRpZiAoIG1pbnV0ZSArIDMwIDwgY29uZmlnLmVuZCApIHtcclxuXHRcdFx0XHRodG1sICs9ICc8c3BhbiBjbGFzcz1cIndwYmNfdHNfYXhpc19kb3RcIiBzdHlsZT1cImxlZnQ6JyArIHBlcmNlbnRfZm9yX21pbnV0ZSggbWludXRlICsgMzAsIGNvbmZpZyApICsgJyU7XCI+PC9zcGFuPic7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHJcblx0XHRmb3IgKCBtaW51dGUgPSBjb25maWcuc3RhcnQgKyBjb25maWcuc3RlcDsgbWludXRlIDwgY29uZmlnLmVuZDsgbWludXRlICs9IGNvbmZpZy5zdGVwICkge1xyXG5cdFx0XHRpZiAoIDAgPT09IG1pbnV0ZSAlIDYwIHx8IDMwID09PSBtaW51dGUgJSA2MCApIHtcclxuXHRcdFx0XHRjb250aW51ZTtcclxuXHRcdFx0fVxyXG5cdFx0XHRodG1sICs9ICc8c3BhbiBjbGFzcz1cIndwYmNfdHNfYXhpc19taW5vclwiIHN0eWxlPVwibGVmdDonICsgcGVyY2VudF9mb3JfbWludXRlKCBtaW51dGUsIGNvbmZpZyApICsgJyU7XCI+PC9zcGFuPic7XHJcblx0XHR9XHJcblxyXG5cdFx0JGF4aXMuaHRtbCggaHRtbCApO1xyXG5cdFx0cmVmcmVzaF9mbG9hdGluZ19oZWFkZXIoICRncmlkLmNsb3Nlc3QoICcud3BiY190c19wYWdlJyApICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBwb3NpdGlvbl9iYXJzKCAkZ3JpZCApIHtcclxuXHRcdHZhciBjb25maWcgPSBnZXRfZ3JpZF9jb25maWcoICRncmlkICk7XHJcblxyXG5cdFx0JGdyaWQuZmluZCggJy53cGJjX3RzX2JhcicgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHZhciAkYmFyID0gJCggdGhpcyApO1xyXG5cdFx0XHR2YXIgc3RhcnQgPSBwYXJzZUludCggJGJhci5hdHRyKCAnZGF0YS13cGJjLXRzLXN0YXJ0JyApLCAxMCApO1xyXG5cdFx0XHR2YXIgZW5kID0gcGFyc2VJbnQoICRiYXIuYXR0ciggJ2RhdGEtd3BiYy10cy1lbmQnICksIDEwICk7XHJcblx0XHRcdHZhciB2aXNpYmxlU3RhcnQgPSBjbGFtcCggc3RhcnQsIGNvbmZpZy5zdGFydCwgY29uZmlnLmVuZCApO1xyXG5cdFx0XHR2YXIgdmlzaWJsZUVuZCA9IGNsYW1wKCBlbmQsIGNvbmZpZy5zdGFydCwgY29uZmlnLmVuZCApO1xyXG5cdFx0XHR2YXIgbGVmdDtcclxuXHRcdFx0dmFyIHdpZHRoO1xyXG5cclxuXHRcdFx0aWYgKCB2aXNpYmxlRW5kIDw9IGNvbmZpZy5zdGFydCB8fCB2aXNpYmxlU3RhcnQgPj0gY29uZmlnLmVuZCB8fCB2aXNpYmxlU3RhcnQgPj0gdmlzaWJsZUVuZCApIHtcclxuXHRcdFx0XHQkYmFyLmhpZGUoKTtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGxlZnQgPSBwZXJjZW50X2Zvcl9taW51dGUoIHZpc2libGVTdGFydCwgY29uZmlnICk7XHJcblx0XHRcdHdpZHRoID0gcGVyY2VudF9mb3JfbWludXRlKCB2aXNpYmxlRW5kLCBjb25maWcgKSAtIGxlZnQ7XHJcblx0XHRcdCRiYXIuc2hvdygpLmNzcyggeyBsZWZ0OiBsZWZ0ICsgJyUnLCB3aWR0aDogd2lkdGggKyAnJScgfSApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gcmVuZGVyX3RpbWVsaW5lX2JhcnMoICRwYWdlLCBiYXJzICkge1xyXG5cdFx0dmFyIHNldHRpbmdzID0gd2luZG93LndwYmNfYXZhaWxhYmlsaXR5X3RpbWVzbG90c19wYWdlIHx8IHt9O1xyXG5cdFx0dmFyIGxhYmVscyA9IHNldHRpbmdzLmkxOG4gfHwge307XHJcblxyXG5cdFx0JHBhZ2UuZmluZCggJy53cGJjX3RzX2JhcltkYXRhLXdwYmMtdHMtc291cmNlPVwic2VydmVyXCJdJyApLnJlbW92ZSgpO1xyXG5cclxuXHRcdCQuZWFjaCggYmFycyB8fCB7fSwgZnVuY3Rpb24gKCBkYXRlLCByZXNvdXJjZXMgKSB7XHJcblx0XHRcdHZhciAkcm93ID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX3Jvd1tkYXRhLXdwYmMtdHMtZGF0ZT1cIicgKyBkYXRlICsgJ1wiXScgKTtcclxuXHJcblx0XHRcdGlmICggISAkcm93Lmxlbmd0aCB8fCAhIHJlc291cmNlcyApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdCQuZWFjaCggcmVzb3VyY2VzLCBmdW5jdGlvbiAoIHJlc291cmNlSWQsIHJlc291cmNlQmFycyApIHtcclxuXHRcdFx0XHQkLmVhY2goIHJlc291cmNlQmFycyB8fCBbXSwgZnVuY3Rpb24gKCBpbmRleCwgaW50ZXJ2YWwgKSB7XHJcblx0XHRcdFx0XHR2YXIgdHlwZSA9ICdibG9ja2VkJyA9PT0gaW50ZXJ2YWwudHlwZSA/ICdibG9ja2VkJyA6ICggJ3VuYXZhaWxhYmxlX2RheScgPT09IGludGVydmFsLnR5cGUgPyAndW5hdmFpbGFibGVfZGF5JyA6ICggJ3dvcmtpbmdfdGltZScgPT09IGludGVydmFsLnR5cGUgPyAnd29ya2luZ190aW1lJyA6ICdib29rZWQnICkgKTtcclxuXHRcdFx0XHRcdHZhciBpY29uID0gJ2Jvb2tlZCcgPT09IHR5cGUgPyAnd3BiY19pY25fbG9jaycgOiAoICd1bmF2YWlsYWJsZV9kYXknID09PSB0eXBlID8gJ3dwYmNfaWNuX2V2ZW50X2J1c3knIDogKCAnd29ya2luZ190aW1lJyA9PT0gdHlwZSA/ICd3cGJjLWJpLWNsb2NrLWhpc3RvcnknIDogJ3dwYmNfaWNuX2RvX25vdF9kaXN0dXJiX29uJyApICk7XHJcblx0XHRcdFx0XHR2YXIgdG9vbHRpcCA9IGludGVydmFsLnRvb2x0aXAgfHwgJyc7XHJcblx0XHRcdFx0XHR2YXIgJGJhciA9ICQoICc8ZGl2IGNsYXNzPVwid3BiY190c19iYXJcIiBkYXRhLXdwYmMtdHMtc291cmNlPVwic2VydmVyXCI+PC9kaXY+JyApO1xyXG5cdFx0XHRcdFx0dmFyICRpY29uV3JhcDtcclxuXHJcblx0XHRcdFx0XHRpZiAoICdib29rZWQnID09PSB0eXBlICYmIGludGVydmFsLmJvb2tpbmdfdXJsICkge1xyXG5cdFx0XHRcdFx0XHQkaWNvbldyYXAgPSAkKCAnPGEgY2xhc3M9XCJ3cGJjX3RzX2Jvb2tpbmdfbGluayB0b29sdGlwX3RvcFwiIHJlbD1cIm5vb3BlbmVyIG5vcmVmZXJyZXJcIj48c3Bhbj48L3NwYW4+PC9hPicgKTtcclxuXHRcdFx0XHRcdFx0JGljb25XcmFwXHJcblx0XHRcdFx0XHRcdFx0LmF0dHIoICdocmVmJywgaW50ZXJ2YWwuYm9va2luZ191cmwgKVxyXG5cdFx0XHRcdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLXRzLWJvb2tpbmctaWQnLCBpbnRlcnZhbC5ib29raW5nX2lkIHx8ICcnIClcclxuXHRcdFx0XHRcdFx0XHQuYXR0ciggJ2FyaWEtbGFiZWwnLCAoIGxhYmVscy5vcGVuX2Jvb2tpbmcgfHwgJ09wZW4gYm9va2luZyBpbiBCb29raW5nIExpc3RpbmcnICkgKyAoIGludGVydmFsLmJvb2tpbmdfaWQgPyAnOiAnICsgaW50ZXJ2YWwuYm9va2luZ19pZCA6ICcnICkgKVxyXG5cdFx0XHRcdFx0XHRcdC5hdHRyKCAnZGF0YS1vcmlnaW5hbC10aXRsZScsIHRvb2x0aXAgfHwgJycgKTtcclxuXHRcdFx0XHRcdH0gZWxzZSBpZiAoICggJ3VuYXZhaWxhYmxlX2RheScgPT09IHR5cGUgfHwgJ3dvcmtpbmdfdGltZScgPT09IHR5cGUgKSAmJiBpbnRlcnZhbC5ydWxlX3VybCApIHtcclxuXHRcdFx0XHRcdFx0JGljb25XcmFwID0gJCggJzxhIGNsYXNzPVwid3BiY190c19ydWxlX2xpbmsgdG9vbHRpcF90b3BcIj48c3Bhbj48L3NwYW4+PC9hPicgKTtcclxuXHRcdFx0XHRcdFx0JGljb25XcmFwXHJcblx0XHRcdFx0XHRcdFx0LmF0dHIoICdocmVmJywgaW50ZXJ2YWwucnVsZV91cmwgKVxyXG5cdFx0XHRcdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLXRzLXJ1bGUtc291cmNlJywgaW50ZXJ2YWwucnVsZV9zb3VyY2UgfHwgaW50ZXJ2YWwuc291cmNlX3R5cGUgfHwgJycgKVxyXG5cdFx0XHRcdFx0XHRcdC5hdHRyKCAnYXJpYS1sYWJlbCcsICggbGFiZWxzLm9wZW5fYXZhaWxhYmlsaXR5X3J1bGUgfHwgJ09wZW4gYXZhaWxhYmlsaXR5IHNldHRpbmdzJyApICsgKCBpbnRlcnZhbC5zdGF0dXNfdGl0bGUgPyAnOiAnICsgaW50ZXJ2YWwuc3RhdHVzX3RpdGxlIDogJycgKSApXHJcblx0XHRcdFx0XHRcdFx0LmF0dHIoICdkYXRhLW9yaWdpbmFsLXRpdGxlJywgdG9vbHRpcCB8fCAnJyApO1xyXG5cdFx0XHRcdFx0fSBlbHNlIHtcclxuXHRcdFx0XHRcdFx0JGljb25XcmFwID0gJCggJzxzcGFuIGNsYXNzPVwid3BiY190c19iYXJfaWNvbiB0b29sdGlwX3RvcFwiPjxzcGFuPjwvc3Bhbj48L3NwYW4+JyApXHJcblx0XHRcdFx0XHRcdFx0LmF0dHIoICdkYXRhLW9yaWdpbmFsLXRpdGxlJywgdG9vbHRpcCB8fCAnJyApO1xyXG5cdFx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRcdCRiYXJcclxuXHRcdFx0XHRcdFx0LmFkZENsYXNzKCAnd3BiY190c19iYXJfJyArIHR5cGUgKVxyXG5cdFx0XHRcdFx0XHQuYXR0ciggJ2RhdGEtd3BiYy10cy1zdGFydCcsIHBhcnNlSW50KCBpbnRlcnZhbC5zdGFydF9taW51dGUsIDEwICkgKVxyXG5cdFx0XHRcdFx0XHQuYXR0ciggJ2RhdGEtd3BiYy10cy1lbmQnLCBwYXJzZUludCggaW50ZXJ2YWwuZW5kX21pbnV0ZSwgMTAgKSApXHJcblx0XHRcdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLXRzLXJlc291cmNlLWlkJywgcmVzb3VyY2VJZCApXHJcblx0XHRcdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLXRzLWJvb2tpbmctaWQnLCBpbnRlcnZhbC5ib29raW5nX2lkIHx8ICcnIClcclxuXHRcdFx0XHRcdFx0LmF0dHIoICdkYXRhLXdwYmMtdHMtYm9va2luZy11cmwnLCBpbnRlcnZhbC5ib29raW5nX3VybCB8fCAnJyApXHJcblx0XHRcdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLXRzLXJ1bGUtdXJsJywgaW50ZXJ2YWwucnVsZV91cmwgfHwgJycgKVxyXG5cdFx0XHRcdFx0XHQuYXR0ciggJ2RhdGEtd3BiYy10cy11bmF2YWlsYWJsZS1pZCcsIGludGVydmFsLnVuYXZhaWxhYmxlX3RpbWVzbG90X2lkIHx8ICcnIClcclxuXHRcdFx0XHRcdFx0LmF0dHIoICdkYXRhLXdwYmMtdHMtc291cmNlLXR5cGUnLCBpbnRlcnZhbC5zb3VyY2VfdHlwZSB8fCAnJyApXHJcblx0XHRcdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLXRzLWVkaXRhYmxlJywgZmFsc2UgPT09IGludGVydmFsLmVkaXRhYmxlID8gJzAnIDogJzEnICk7XHJcblx0XHRcdFx0XHRpZiAoIHRvb2x0aXAgKSB7XHJcblx0XHRcdFx0XHRcdCRiYXIuYXR0ciggJ2RhdGEtb3JpZ2luYWwtdGl0bGUnLCB0b29sdGlwICkuYWRkQ2xhc3MoICd0b29sdGlwX3RvcCcgKTtcclxuXHRcdFx0XHRcdH1cclxuXHRcdFx0XHRcdCRpY29uV3JhcC5maW5kKCAnc3BhbicgKS5hZGRDbGFzcyggaWNvbiApO1xyXG5cdFx0XHRcdFx0JGJhci5hcHBlbmQoICRpY29uV3JhcCApO1xyXG5cdFx0XHRcdFx0JHJvdy5maW5kKCAnLndwYmNfdHNfbGFuZScgKS5hcHBlbmQoICRiYXIgKTtcclxuXHRcdFx0XHR9ICk7XHJcblx0XHRcdH0gKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHRwb3NpdGlvbl9iYXJzKCAkcGFnZS5maW5kKCAnLndwYmNfdHNfZ3JpZCcgKSApO1xyXG5cdFx0cmVmcmVzaF9iYXJfdG9vbHRpcHMoICRwYWdlICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBsb2FkX2Jsb2NrZWRfaW50ZXJ2YWxzKCAkcGFnZSApIHtcclxuXHRcdHZhciBzZXR0aW5ncyA9IHdpbmRvdy53cGJjX2F2YWlsYWJpbGl0eV90aW1lc2xvdHNfcGFnZSB8fCB7fTtcclxuXHRcdHZhciAkZGF0ZVJhbmdlID0gZ2V0X2NvbnRyb2woICRwYWdlLCAnZGF0ZV9yYW5nZScgKTtcclxuXHRcdHZhciBsYWJlbHMgPSBzZXR0aW5ncy5pMThuIHx8IHt9O1xyXG5cdFx0dmFyIHJlcXVlc3RJZDtcclxuXHJcblx0XHRpZiAoICEgc2V0dGluZ3MuYWpheF91cmwgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIGFjdGl2ZUxvYWRSZXF1ZXN0ICYmIGFjdGl2ZUxvYWRSZXF1ZXN0LnJlYWR5U3RhdGUgIT09IDQgKSB7XHJcblx0XHRcdGFjdGl2ZUxvYWRSZXF1ZXN0LmFib3J0KCk7XHJcblx0XHR9XHJcblxyXG5cdFx0cmVxdWVzdElkID0gKythY3RpdmVMb2FkUmVxdWVzdElkO1xyXG5cdFx0c2V0X3RpbWVsaW5lX2xvYWRpbmcoICRwYWdlLCB0cnVlLCBsYWJlbHMubG9hZGluZyB8fCAnTG9hZGluZycgKTtcclxuXHJcblx0XHRhY3RpdmVMb2FkUmVxdWVzdCA9ICQucG9zdCggc2V0dGluZ3MuYWpheF91cmwsIHtcclxuXHRcdFx0YWN0aW9uOiAnV1BCQ19BSlhfQVZBSUxBQklMSVRZX1RJTUVTTE9UU19SRUFEJyxcclxuXHRcdFx0bm9uY2U6IHNldHRpbmdzLm5vbmNlLFxyXG5cdFx0XHRyZXNvdXJjZV9pZDogZ2V0X2NvbnRyb2woICRwYWdlLCAncmVzb3VyY2UnICkudmFsKCksXHJcblx0XHRcdGRhdGVfc3RhcnQ6ICRkYXRlUmFuZ2UuYXR0ciggJ2RhdGEtd3BiYy10cy1zdGFydCcgKSxcclxuXHRcdFx0ZGF0ZV9lbmQ6ICRkYXRlUmFuZ2UuYXR0ciggJ2RhdGEtd3BiYy10cy1lbmQnIClcclxuXHRcdH0gKS5kb25lKCBmdW5jdGlvbiAoIHJlc3BvbnNlICkge1xyXG5cdFx0XHRpZiAoIHJlcXVlc3RJZCAhPT0gYWN0aXZlTG9hZFJlcXVlc3RJZCApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHRcdFx0aWYgKCByZXNwb25zZSAmJiByZXNwb25zZS5zdWNjZXNzICYmIHJlc3BvbnNlLmRhdGEgKSB7XHJcblx0XHRcdFx0cmVuZGVyX3RpbWVsaW5lX2JhcnMoICRwYWdlLCByZXNwb25zZS5kYXRhLmJhcnMgKTtcclxuXHRcdFx0fVxyXG5cdFx0fSApLmZhaWwoIGZ1bmN0aW9uICggeGhyLCB0ZXh0U3RhdHVzICkge1xyXG5cdFx0XHRpZiAoICdhYm9ydCcgIT09IHRleHRTdGF0dXMgJiYgd2luZG93LndwYmNfYWRtaW5fc2hvd19tZXNzYWdlICkge1xyXG5cdFx0XHRcdHdwYmNfYWRtaW5fc2hvd19tZXNzYWdlKCBsYWJlbHMuc2F2ZV9lcnJvciB8fCAnVW5hYmxlIHRvIHNhdmUgdGltZS1zbG90IGF2YWlsYWJpbGl0eS4nLCAnZXJyb3InLCA1MDAwICk7XHJcblx0XHRcdH1cclxuXHRcdH0gKS5hbHdheXMoIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0aWYgKCByZXF1ZXN0SWQgPT09IGFjdGl2ZUxvYWRSZXF1ZXN0SWQgKSB7XHJcblx0XHRcdFx0c2V0X3RpbWVsaW5lX2xvYWRpbmcoICRwYWdlLCBmYWxzZSApO1xyXG5cdFx0XHR9XHJcblx0XHR9ICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfcm93c19iZXR3ZWVuKCAkcGFnZSwgc3RhcnRSb3csIGVuZFJvdyApIHtcclxuXHRcdHZhciBzdGFydEluZGV4ID0gcGFyc2VJbnQoIHN0YXJ0Um93LCAxMCApO1xyXG5cdFx0dmFyIGVuZEluZGV4ID0gcGFyc2VJbnQoIGVuZFJvdywgMTAgKTtcclxuXHRcdHZhciBtaW4gPSBNYXRoLm1pbiggc3RhcnRJbmRleCwgZW5kSW5kZXggKTtcclxuXHRcdHZhciBtYXggPSBNYXRoLm1heCggc3RhcnRJbmRleCwgZW5kSW5kZXggKTtcclxuXHRcdHZhciByb3dzID0gW107XHJcblx0XHR2YXIgaTtcclxuXHJcblx0XHRmb3IgKCBpID0gbWluOyBpIDw9IG1heDsgaSsrICkge1xyXG5cdFx0XHRpZiAoICRwYWdlLmZpbmQoICcud3BiY190c19yb3dbZGF0YS13cGJjLXRzLXJvdz1cIicgKyBpICsgJ1wiXScgKS5sZW5ndGggKSB7XHJcblx0XHRcdFx0cm93cy5wdXNoKCBTdHJpbmcoIGkgKSApO1xyXG5cdFx0XHR9XHJcblx0XHR9XHJcblxyXG5cdFx0cmV0dXJuIHJvd3M7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiByb3dfbGFiZWwoICRwYWdlLCByb3dJZCApIHtcclxuXHRcdHJldHVybiB0cmltX3RleHQoICRwYWdlLmZpbmQoICcud3BiY190c19yb3dbZGF0YS13cGJjLXRzLXJvdz1cIicgKyByb3dJZCArICdcIl0gLndwYmNfdHNfcm93X2xhYmVsX3RleHQnICkudGV4dCgpICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBlc2NhcGVfaHRtbCggdmFsdWUgKSB7XHJcblx0XHRyZXR1cm4gJCggJzxkaXYgLz4nICkudGV4dCggdmFsdWUgKS5odG1sKCk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBwb3NpdGlvbl9sb2FkaW5nX292ZXJsYXkoICRwYWdlICkge1xyXG5cdFx0dmFyICRjYXJkID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX3RpbWVsaW5lX2NhcmQnICkuZmlyc3QoKTtcclxuXHRcdHZhciBjYXJkID0gJGNhcmQuZ2V0KCAwICk7XHJcblx0XHR2YXIgJG92ZXJsYXkgPSAkY2FyZC5maW5kKCAnLndwYmNfdHNfbG9hZGluZ19vdmVybGF5JyApLmZpcnN0KCk7XHJcblxyXG5cdFx0aWYgKCAhIGNhcmQgfHwgISAkb3ZlcmxheS5sZW5ndGggKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHQkb3ZlcmxheS5jc3MoIHtcclxuXHRcdFx0d2lkdGg6IGNhcmQuY2xpZW50V2lkdGggKyAncHgnLFxyXG5cdFx0XHRoZWlnaHQ6IGNhcmQuY2xpZW50SGVpZ2h0ICsgJ3B4JyxcclxuXHRcdFx0dHJhbnNmb3JtOiAndHJhbnNsYXRlKCcgKyBjYXJkLnNjcm9sbExlZnQgKyAncHgsJyArIGNhcmQuc2Nyb2xsVG9wICsgJ3B4KSdcclxuXHRcdH0gKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHNldF90aW1lbGluZV9sb2FkaW5nKCAkcGFnZSwgaXNMb2FkaW5nLCBsYWJlbCApIHtcclxuXHRcdHZhciAkY2FyZCA9ICRwYWdlLmZpbmQoICcud3BiY190c190aW1lbGluZV9jYXJkJyApO1xyXG5cdFx0dmFyICRvdmVybGF5O1xyXG5cclxuXHRcdCRjYXJkXHJcblx0XHRcdC50b2dnbGVDbGFzcyggJ2lzLWxvYWRpbmcnLCAhISBpc0xvYWRpbmcgKVxyXG5cdFx0XHQuZmluZCggJy53cGJjX3RzX2xvYWRpbmdfb3ZlcmxheScgKVxyXG5cdFx0XHQuYXR0ciggJ2FyaWEtaGlkZGVuJywgaXNMb2FkaW5nID8gJ2ZhbHNlJyA6ICd0cnVlJyApO1xyXG5cclxuXHRcdGlmICggbGFiZWwgKSB7XHJcblx0XHRcdCRvdmVybGF5ID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX2xvYWRpbmdfb3ZlcmxheScgKS5maXJzdCgpO1xyXG5cdFx0XHQkb3ZlcmxheS5maW5kKCAnLndwYmNfc3BpbnNfbG9hZGluZ19jb250YWluZXIgPiBzcGFuJyApLnRleHQoIGxhYmVsICsgJy4uLicgKTtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIGlzTG9hZGluZyApIHtcclxuXHRcdFx0cG9zaXRpb25fbG9hZGluZ19vdmVybGF5KCAkcGFnZSApO1xyXG5cdFx0XHQkY2FyZC5vZmYoICdzY3JvbGwud3BiY190c19sb2FkaW5nX292ZXJsYXknICkub24oICdzY3JvbGwud3BiY190c19sb2FkaW5nX292ZXJsYXknLCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdFx0cG9zaXRpb25fbG9hZGluZ19vdmVybGF5KCAkcGFnZSApO1xyXG5cdFx0XHR9ICk7XHJcblx0XHR9IGVsc2Uge1xyXG5cdFx0XHQkY2FyZC5vZmYoICdzY3JvbGwud3BiY190c19sb2FkaW5nX292ZXJsYXknICk7XHJcblx0XHRcdCRwYWdlLmZpbmQoICcud3BiY190c19sb2FkaW5nX292ZXJsYXknICkuY3NzKCB7XHJcblx0XHRcdFx0d2lkdGg6ICcnLFxyXG5cdFx0XHRcdGhlaWdodDogJycsXHJcblx0XHRcdFx0dHJhbnNmb3JtOiAnJ1xyXG5cdFx0XHR9ICk7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzZXRfYWN0aW9uX2J1dHRvbnNfYnVzeSggJHBhZ2UsIGlzQnVzeSApIHtcclxuXHRcdHZhciAkc2NvcGUgPSAkcGFnZS5hZGQoICRwYWdlLmNsb3Nlc3QoICcubW9kYWwnICkgKS5hZGQoICQoICcud3BiY190c19yaWdodGJhcl9wYW5lbHMnICkgKTtcclxuXHJcblx0XHQkc2NvcGVcclxuXHRcdFx0LmZpbmQoICdbZGF0YS13cGJjLXRzLWNvbW1hbmRdLCAud3BiY190c19jbGVhcl9zZWxlY3Rpb24nIClcclxuXHRcdFx0LnRvZ2dsZUNsYXNzKCAnZGlzYWJsZWQnLCAhISBpc0J1c3kgKVxyXG5cdFx0XHQuYXR0ciggJ2FyaWEtZGlzYWJsZWQnLCBpc0J1c3kgPyAndHJ1ZScgOiAnZmFsc2UnICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBpc19mdWxsX3BhZ2VfY29tcG9uZW50KCAkcGFnZSApIHtcclxuXHRcdHJldHVybiAoXHJcblx0XHRcdCEgJHBhZ2UuaGFzQ2xhc3MoICd3cGJjX3RzX3BvcHVwJyApXHJcblx0XHRcdCYmICRwYWdlLmNsb3Nlc3QoICcud3BiY19hZG1pbl9wYWdlX190YWJfX3RpbWVfc2xvdHNfYXZhaWxhYmlsaXR5JyApLmxlbmd0aCA+IDBcclxuXHRcdCk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfZmxvYXRpbmdfaGVhZGVyX25hbWVzcGFjZSggJHBhZ2UgKSB7XHJcblx0XHRyZXR1cm4gJy53cGJjX3RzX2Zsb2F0aW5nXycgKyBTdHJpbmcoICRwYWdlLmF0dHIoICdkYXRhLXdwYmMtdHMtaWQtcHJlZml4JyApIHx8ICdwYWdlJyApLnJlcGxhY2UoIC9bXlxcd10vZywgJ18nICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfdG9wX25hdl9ib3R0b20oKSB7XHJcblx0XHR2YXIgJHRvcE5hdiA9ICQoICcud3BiY191aV9lbF9fdG9wX25hdjp2aXNpYmxlJyApLmZpcnN0KCk7XHJcblx0XHR2YXIgcmVjdDtcclxuXHJcblx0XHRpZiAoICEgJHRvcE5hdi5sZW5ndGggKSB7XHJcblx0XHRcdHJldHVybiAwO1xyXG5cdFx0fVxyXG5cclxuXHRcdHJlY3QgPSAkdG9wTmF2LmdldCggMCApLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG5cdFx0cmV0dXJuIE1hdGgubWF4KCAwLCBNYXRoLnJvdW5kKCByZWN0LmJvdHRvbSApICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBlbnN1cmVfZmxvYXRpbmdfaGVhZGVyKCAkcGFnZSApIHtcclxuXHRcdHZhciAkZmxvYXRpbmcgPSAkcGFnZS5jaGlsZHJlbiggJy53cGJjX3RzX2Zsb2F0aW5nX2hlYWRlcicgKTtcclxuXHRcdHZhciAkaGVhZGVyO1xyXG5cclxuXHRcdGlmICggJGZsb2F0aW5nLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuICRmbG9hdGluZztcclxuXHRcdH1cclxuXHJcblx0XHQkaGVhZGVyID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX2dyaWQgPiAud3BiY190c19oZWFkZXInICkuZmlyc3QoKTtcclxuXHRcdCRmbG9hdGluZyA9ICQoICc8ZGl2IGNsYXNzPVwid3BiY190c19mbG9hdGluZ19oZWFkZXJcIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L2Rpdj4nICkuYXBwZW5kVG8oICRwYWdlICk7XHJcblxyXG5cdFx0aWYgKCAkaGVhZGVyLmxlbmd0aCApIHtcclxuXHRcdFx0JGZsb2F0aW5nLmFwcGVuZCggJGhlYWRlci5jbG9uZSggZmFsc2UsIGZhbHNlICkgKTtcclxuXHRcdH1cclxuXHJcblx0XHRyZXR1cm4gJGZsb2F0aW5nO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc3luY19mbG9hdGluZ19oZWFkZXIoICRwYWdlICkge1xyXG5cdFx0dmFyICRmbG9hdGluZztcclxuXHRcdHZhciAkY2FyZDtcclxuXHRcdHZhciAkZ3JpZDtcclxuXHRcdHZhciAkaGVhZGVyO1xyXG5cdFx0dmFyIGNhcmQ7XHJcblx0XHR2YXIgY2FyZFJlY3Q7XHJcblx0XHR2YXIgaGVhZGVyUmVjdDtcclxuXHRcdHZhciB0b3BPZmZzZXQ7XHJcblx0XHR2YXIgc2hvdWxkU2hvdztcclxuXHJcblx0XHRpZiAoICEgaXNfZnVsbF9wYWdlX2NvbXBvbmVudCggJHBhZ2UgKSApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRmbG9hdGluZyA9IGVuc3VyZV9mbG9hdGluZ19oZWFkZXIoICRwYWdlICk7XHJcblx0XHQkY2FyZCA9ICRwYWdlLmZpbmQoICcud3BiY190c190aW1lbGluZV9jYXJkJyApLmZpcnN0KCk7XHJcblx0XHQkZ3JpZCA9ICRwYWdlLmZpbmQoICcud3BiY190c19ncmlkJyApLmZpcnN0KCk7XHJcblx0XHQkaGVhZGVyID0gJGdyaWQuZmluZCggJz4gLndwYmNfdHNfaGVhZGVyJyApLmZpcnN0KCk7XHJcblx0XHRjYXJkID0gJGNhcmQuZ2V0KCAwICk7XHJcblxyXG5cdFx0aWYgKCAhIGNhcmQgfHwgISAkZ3JpZC5sZW5ndGggfHwgISAkaGVhZGVyLmxlbmd0aCApIHtcclxuXHRcdFx0JGZsb2F0aW5nLnJlbW92ZUNsYXNzKCAnaXMtdmlzaWJsZScgKTtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGNhcmRSZWN0ID0gY2FyZC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcclxuXHRcdGhlYWRlclJlY3QgPSAkaGVhZGVyLmdldCggMCApLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xyXG5cdFx0dG9wT2Zmc2V0ID0gZ2V0X3RvcF9uYXZfYm90dG9tKCk7XHJcblx0XHRzaG91bGRTaG93ID0gKCBoZWFkZXJSZWN0LnRvcCA8IHRvcE9mZnNldCApICYmICggY2FyZFJlY3QuYm90dG9tID4gKCB0b3BPZmZzZXQgKyBoZWFkZXJSZWN0LmhlaWdodCApICk7XHJcblxyXG5cdFx0aWYgKCAhIHNob3VsZFNob3cgKSB7XHJcblx0XHRcdCRmbG9hdGluZy5yZW1vdmVDbGFzcyggJ2lzLXZpc2libGUnICk7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHQkZmxvYXRpbmdcclxuXHRcdFx0LmNzcygge1xyXG5cdFx0XHRcdHRvcDogdG9wT2Zmc2V0ICsgJ3B4JyxcclxuXHRcdFx0XHRsZWZ0OiBNYXRoLnJvdW5kKCBjYXJkUmVjdC5sZWZ0ICkgKyAncHgnLFxyXG5cdFx0XHRcdHdpZHRoOiBNYXRoLnJvdW5kKCBjYXJkLmNsaWVudFdpZHRoICkgKyAncHgnLFxyXG5cdFx0XHRcdCctLXdwYmMtdHMtZmxvYXRpbmctc2Nyb2xsLWxlZnQnOiAoIC0xICogY2FyZC5zY3JvbGxMZWZ0ICkgKyAncHgnLFxyXG5cdFx0XHRcdCctLXdwYmMtdHMtZmxvYXRpbmctc2Nyb2xsLWxlZnQtYWJzJzogY2FyZC5zY3JvbGxMZWZ0ICsgJ3B4J1xyXG5cdFx0XHR9IClcclxuXHRcdFx0LmFkZENsYXNzKCAnaXMtdmlzaWJsZScgKTtcclxuXHJcblx0XHQkZmxvYXRpbmcuY2hpbGRyZW4oICcud3BiY190c19oZWFkZXInICkuY3NzKCAnd2lkdGgnLCBNYXRoLnJvdW5kKCAkZ3JpZC5vdXRlcldpZHRoKCkgKSArICdweCcgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHJlZnJlc2hfZmxvYXRpbmdfaGVhZGVyKCAkcGFnZSApIHtcclxuXHRcdHZhciAkZmxvYXRpbmc7XHJcblx0XHR2YXIgJGhlYWRlcjtcclxuXHJcblx0XHRpZiAoICEgJHBhZ2UgfHwgISAkcGFnZS5sZW5ndGggfHwgISBpc19mdWxsX3BhZ2VfY29tcG9uZW50KCAkcGFnZSApICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0JGZsb2F0aW5nID0gJHBhZ2UuY2hpbGRyZW4oICcud3BiY190c19mbG9hdGluZ19oZWFkZXInICk7XHJcblxyXG5cdFx0aWYgKCAhICRmbG9hdGluZy5sZW5ndGggKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHQkaGVhZGVyID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX2dyaWQgPiAud3BiY190c19oZWFkZXInICkuZmlyc3QoKTtcclxuXHRcdCRmbG9hdGluZy5lbXB0eSgpO1xyXG5cclxuXHRcdGlmICggJGhlYWRlci5sZW5ndGggKSB7XHJcblx0XHRcdCRmbG9hdGluZy5hcHBlbmQoICRoZWFkZXIuY2xvbmUoIGZhbHNlLCBmYWxzZSApICk7XHJcblx0XHR9XHJcblxyXG5cdFx0c3luY19mbG9hdGluZ19oZWFkZXIoICRwYWdlICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBiaW5kX2Zsb2F0aW5nX2hlYWRlciggJHBhZ2UgKSB7XHJcblx0XHR2YXIgbmFtZXNwYWNlO1xyXG5cclxuXHRcdGlmICggISBpc19mdWxsX3BhZ2VfY29tcG9uZW50KCAkcGFnZSApICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0bmFtZXNwYWNlID0gZ2V0X2Zsb2F0aW5nX2hlYWRlcl9uYW1lc3BhY2UoICRwYWdlICk7XHJcblx0XHRlbnN1cmVfZmxvYXRpbmdfaGVhZGVyKCAkcGFnZSApO1xyXG5cclxuXHRcdCQoIHdpbmRvdyApXHJcblx0XHRcdC5vZmYoICdzY3JvbGwnICsgbmFtZXNwYWNlICsgJyByZXNpemUnICsgbmFtZXNwYWNlIClcclxuXHRcdFx0Lm9uKCAnc2Nyb2xsJyArIG5hbWVzcGFjZSArICcgcmVzaXplJyArIG5hbWVzcGFjZSwgZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdHN5bmNfZmxvYXRpbmdfaGVhZGVyKCAkcGFnZSApO1xyXG5cdFx0XHR9ICk7XHJcblxyXG5cdFx0JHBhZ2UuZmluZCggJy53cGJjX3RzX3RpbWVsaW5lX2NhcmQnIClcclxuXHRcdFx0Lm9mZiggJ3Njcm9sbCcgKyBuYW1lc3BhY2UgKVxyXG5cdFx0XHQub24oICdzY3JvbGwnICsgbmFtZXNwYWNlLCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdFx0c3luY19mbG9hdGluZ19oZWFkZXIoICRwYWdlICk7XHJcblx0XHRcdH0gKTtcclxuXHJcblx0XHQkKCBkb2N1bWVudCApXHJcblx0XHRcdC5vZmYoICdjbGljaycgKyBuYW1lc3BhY2UgKVxyXG5cdFx0XHQub24oICdjbGljaycgKyBuYW1lc3BhY2UsICcud3BiY191aV9fdG9wX25hdl9fYnRuX3Nob3dfbGVmdF92ZXJ0aWNhbF9uYXYsIC53cGJjX3VpX190b3BfbmF2X19idG5fc2hvd19yaWdodF92ZXJ0aWNhbF9uYXYsIC53cGJjX3VpX190b3BfbmF2X19idG5fZnVsbF9zY3JlZW4sIC53cGJjX3VpX190b3BfbmF2X19idG5fbm9ybWFsX3NjcmVlbicsIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0XHR3aW5kb3cuc2V0VGltZW91dCggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdFx0c3luY19mbG9hdGluZ19oZWFkZXIoICRwYWdlICk7XHJcblx0XHRcdFx0fSwgODAgKTtcclxuXHRcdFx0fSApO1xyXG5cclxuXHRcdHN5bmNfZmxvYXRpbmdfaGVhZGVyKCAkcGFnZSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gcmVmcmVzaF9iYXJfdG9vbHRpcHMoICRwYWdlICkge1xyXG5cdFx0dmFyICR0b29sdGlwU2NvcGUgPSAkcGFnZS5maW5kKCAnLndwYmNfdHNfdGltZWxpbmVfY2FyZCcgKS5maXJzdCgpO1xyXG5cdFx0dmFyIHRvb2x0aXBTY29wZUlkO1xyXG5cdFx0dmFyIGRpZEluaXRpYWxpemVUb29sdGlwcyA9IGZhbHNlO1xyXG5cclxuXHRcdCRwYWdlLmZpbmQoICcud3BiY190c19iYXIudG9vbHRpcF90b3AsIC53cGJjX3RzX2Jhcl9pY29uLnRvb2x0aXBfdG9wLCAud3BiY190c19ib29raW5nX2xpbmsudG9vbHRpcF90b3AsIC53cGJjX3RzX3J1bGVfbGluay50b29sdGlwX3RvcCcgKS5lYWNoKCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdGlmICggdGhpcy5fdGlwcHkgKSB7XHJcblx0XHRcdFx0dGhpcy5fdGlwcHkuZGVzdHJveSgpO1xyXG5cdFx0XHR9XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0aWYgKCAnZnVuY3Rpb24nID09PSB0eXBlb2Ygd2luZG93LndwYmNfZGVmaW5lX3RpcHB5X3Rvb2x0aXBzICkge1xyXG5cdFx0XHRpZiAoICR0b29sdGlwU2NvcGUubGVuZ3RoICkge1xyXG5cdFx0XHRcdHRvb2x0aXBTY29wZUlkID0gJHRvb2x0aXBTY29wZS5hdHRyKCAnaWQnICk7XHJcblxyXG5cdFx0XHRcdGlmICggISB0b29sdGlwU2NvcGVJZCApIHtcclxuXHRcdFx0XHRcdHRvb2x0aXBTY29wZUlkID0gJ3dwYmNfdHNfdGltZWxpbmVfdG9vbHRpcF9zY29wZV8nICsgbmV4dFRvb2x0aXBTY29wZUlkO1xyXG5cdFx0XHRcdFx0bmV4dFRvb2x0aXBTY29wZUlkKys7XHJcblx0XHRcdFx0XHQkdG9vbHRpcFNjb3BlLmF0dHIoICdpZCcsIHRvb2x0aXBTY29wZUlkICk7XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHRkaWRJbml0aWFsaXplVG9vbHRpcHMgPSB3aW5kb3cud3BiY19kZWZpbmVfdGlwcHlfdG9vbHRpcHMoICcjJyArIHRvb2x0aXBTY29wZUlkICsgJyAnICk7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGlmICggZGlkSW5pdGlhbGl6ZVRvb2x0aXBzICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cclxuXHRcdCRwYWdlLmZpbmQoICdbZGF0YS1vcmlnaW5hbC10aXRsZV0nICkuZWFjaCggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRpZiAoICEgJCggdGhpcyApLmF0dHIoICd0aXRsZScgKSApIHtcclxuXHRcdFx0XHQkKCB0aGlzICkuYXR0ciggJ3RpdGxlJywgJCggdGhpcyApLmF0dHIoICdkYXRhLW9yaWdpbmFsLXRpdGxlJyApICk7XHJcblx0XHRcdH1cclxuXHRcdH0gKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGlzX2Jvb2tpbmdfbGlzdGluZ19zZWFyY2hfYXZhaWxhYmxlKCkge1xyXG5cdFx0cmV0dXJuIChcclxuXHRcdFx0J2Z1bmN0aW9uJyA9PT0gdHlwZW9mIHdpbmRvdy53cGJjX2FqeF9ib29raW5nX3NlbmRfc2VhcmNoX3JlcXVlc3Rfd2l0aF9wYXJhbXNcclxuXHRcdFx0JiYgJ3VuZGVmaW5lZCcgIT09IHR5cGVvZiB3aW5kb3cud3BiY19hanhfYm9va2luZ19saXN0aW5nXHJcblx0XHRcdCYmICQoICcjd3BiY19zZWFyY2hfZmllbGQnICkubGVuZ3RoXHJcblx0XHQpO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gY2xvc2VfdGltZV9zbG90c19wb3B1cCggJHBhZ2UsIGFmdGVyQ2xvc2UgKSB7XHJcblx0XHR2YXIgJG1vZGFsID0gJHBhZ2UuY2xvc2VzdCggJy53cGJjX21vZGFsX19hdmFpbGFiaWxpdHlfdGltZXNsb3RzX19zZWN0aW9uLCAubW9kYWwnICk7XHJcblx0XHR2YXIgaXNDYWxsYmFja0RvbmUgPSBmYWxzZTtcclxuXHRcdHZhciBydW5fY2FsbGJhY2sgPSBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdGlmICggaXNDYWxsYmFja0RvbmUgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblx0XHRcdGlzQ2FsbGJhY2tEb25lID0gdHJ1ZTtcclxuXHJcblx0XHRcdGlmICggJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mIGFmdGVyQ2xvc2UgKSB7XHJcblx0XHRcdFx0YWZ0ZXJDbG9zZSgpO1xyXG5cdFx0XHR9XHJcblx0XHR9O1xyXG5cclxuXHRcdGlmICggISAkbW9kYWwubGVuZ3RoICkge1xyXG5cdFx0XHRydW5fY2FsbGJhY2soKTtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggISAkbW9kYWwuaXMoICc6dmlzaWJsZScgKSApIHtcclxuXHRcdFx0cnVuX2NhbGxiYWNrKCk7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoICdmdW5jdGlvbicgPT09IHR5cGVvZiBhZnRlckNsb3NlICkge1xyXG5cdFx0XHQkbW9kYWwub25lKCAnaGlkZGVuLndwYmMubW9kYWwgaGlkZGVuLmJzLm1vZGFsJywgcnVuX2NhbGxiYWNrICk7XHJcblx0XHRcdHdpbmRvdy5zZXRUaW1lb3V0KCBydW5fY2FsbGJhY2ssIDUwMCApO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mICRtb2RhbC53cGJjX215X21vZGFsICkge1xyXG5cdFx0XHQkbW9kYWwud3BiY19teV9tb2RhbCggJ2hpZGUnICk7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoICdmdW5jdGlvbicgPT09IHR5cGVvZiAkbW9kYWwubW9kYWwgKSB7XHJcblx0XHRcdCRtb2RhbC5tb2RhbCggJ2hpZGUnICk7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHQkbW9kYWwuZmluZCggJ1tkYXRhLWRpc21pc3M9XCJtb2RhbFwiXScgKS5maXJzdCgpLnRyaWdnZXIoICdjbGljaycgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHNlYXJjaF9ib29raW5nX2luX2N1cnJlbnRfbGlzdGluZyggJHBhZ2UsIGJvb2tpbmdJZCApIHtcclxuXHRcdHZhciBrZXl3b3JkID0gJ2lkOicgKyBwYXJzZUludCggYm9va2luZ0lkLCAxMCApO1xyXG5cclxuXHRcdCQoICcjd3BiY19zZWFyY2hfZmllbGQnICkudmFsKCBrZXl3b3JkICk7XHJcblx0XHRjbG9zZV90aW1lX3Nsb3RzX3BvcHVwKCAkcGFnZSApO1xyXG5cdFx0d2luZG93LndwYmNfYWp4X2Jvb2tpbmdfc2VuZF9zZWFyY2hfcmVxdWVzdF93aXRoX3BhcmFtcygge1xyXG5cdFx0XHQna2V5d29yZCc6IGtleXdvcmQsXHJcblx0XHRcdCdwYWdlX251bSc6IDFcclxuXHRcdH0gKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGhhbmRsZV9ib29rZWRfYmFyX2NsaWNrKCAkcGFnZSwgZXZlbnQgKSB7XHJcblx0XHR2YXIgJGJhciA9ICQoIGV2ZW50LmN1cnJlbnRUYXJnZXQgKTtcclxuXHRcdHZhciAkbGluayA9ICQoIGV2ZW50LnRhcmdldCApLmNsb3Nlc3QoICcud3BiY190c19ib29raW5nX2xpbmsnICk7XHJcblx0XHR2YXIgYm9va2luZ0lkID0gJGJhci5hdHRyKCAnZGF0YS13cGJjLXRzLWJvb2tpbmctaWQnICkgfHwgJGxpbmsuYXR0ciggJ2RhdGEtd3BiYy10cy1ib29raW5nLWlkJyApO1xyXG5cdFx0dmFyIGJvb2tpbmdVcmwgPSAkYmFyLmF0dHIoICdkYXRhLXdwYmMtdHMtYm9va2luZy11cmwnICkgfHwgJGxpbmsuYXR0ciggJ2hyZWYnICk7XHJcblxyXG5cdFx0aWYgKCAhIGJvb2tpbmdJZCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggaXNfYm9va2luZ19saXN0aW5nX3NlYXJjaF9hdmFpbGFibGUoKSApIHtcclxuXHRcdFx0ZXZlbnQucHJldmVudERlZmF1bHQoKTtcclxuXHRcdFx0ZXZlbnQuc3RvcFByb3BhZ2F0aW9uKCk7XHJcblx0XHRcdHNlYXJjaF9ib29raW5nX2luX2N1cnJlbnRfbGlzdGluZyggJHBhZ2UsIGJvb2tpbmdJZCApO1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCAhICRsaW5rLmxlbmd0aCAmJiBib29raW5nVXJsICkge1xyXG5cdFx0XHRldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xyXG5cdFx0XHR3aW5kb3cubG9jYXRpb24uaHJlZiA9IGJvb2tpbmdVcmw7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiB1bmlxdWVfZGF0ZXNfZnJvbV9zZWxlY3Rpb25zKCAkcGFnZSApIHtcclxuXHRcdHZhciBkYXRlcyA9IHt9O1xyXG5cdFx0JC5lYWNoKCBzZWxlY3Rpb25SYW5nZXMsIGZ1bmN0aW9uICggaW5kZXgsIGl0ZW0gKSB7XHJcblx0XHRcdCQuZWFjaCggaXRlbS5yb3dzLCBmdW5jdGlvbiAoIHJvd0luZGV4LCByb3dJZCApIHtcclxuXHRcdFx0XHR2YXIgbGFiZWwgPSByb3dfbGFiZWwoICRwYWdlLCByb3dJZCApO1xyXG5cdFx0XHRcdGlmICggbGFiZWwgKSB7XHJcblx0XHRcdFx0XHRkYXRlc1sgbGFiZWwgXSA9IHRydWU7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHR9ICk7XHJcblx0XHR9ICk7XHJcblx0XHRyZXR1cm4gT2JqZWN0LmtleXMoIGRhdGVzICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfc2VsZWN0aW9uX3BheWxvYWQoICRwYWdlICkge1xyXG5cdFx0dmFyIHBheWxvYWQgPSBbXTtcclxuXHJcblx0XHQkLmVhY2goIHNlbGVjdGlvblJhbmdlcywgZnVuY3Rpb24gKCBpbmRleCwgaXRlbSApIHtcclxuXHRcdFx0JC5lYWNoKCBpdGVtLnJvd3MsIGZ1bmN0aW9uICggcm93SW5kZXgsIHJvd0lkICkge1xyXG5cdFx0XHRcdHZhciAkcm93ID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX3Jvd1tkYXRhLXdwYmMtdHMtcm93PVwiJyArIHJvd0lkICsgJ1wiXScgKTtcclxuXHRcdFx0XHR2YXIgZGF0ZSA9ICRyb3cuYXR0ciggJ2RhdGEtd3BiYy10cy1kYXRlJyApO1xyXG5cclxuXHRcdFx0XHRpZiAoICEgZGF0ZSApIHtcclxuXHRcdFx0XHRcdHJldHVybjtcclxuXHRcdFx0XHR9XHJcblxyXG5cdFx0XHRcdHBheWxvYWQucHVzaCgge1xyXG5cdFx0XHRcdFx0ZGF0ZTogZGF0ZSxcclxuXHRcdFx0XHRcdHN0YXJ0X3NlY29uZDogaXRlbS5zdGFydCAqIDYwLFxyXG5cdFx0XHRcdFx0ZW5kX3NlY29uZDogaXRlbS5lbmQgKiA2MFxyXG5cdFx0XHRcdH0gKTtcclxuXHRcdFx0fSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdHBheWxvYWQuc29ydCggZnVuY3Rpb24gKCBhLCBiICkge1xyXG5cdFx0XHRpZiAoIGEuZGF0ZSAhPT0gYi5kYXRlICkge1xyXG5cdFx0XHRcdHJldHVybiBhLmRhdGUgPCBiLmRhdGUgPyAtMSA6IDE7XHJcblx0XHRcdH1cclxuXHRcdFx0aWYgKCBhLnN0YXJ0X3NlY29uZCAhPT0gYi5zdGFydF9zZWNvbmQgKSB7XHJcblx0XHRcdFx0cmV0dXJuIGEuc3RhcnRfc2Vjb25kIC0gYi5zdGFydF9zZWNvbmQ7XHJcblx0XHRcdH1cclxuXHRcdFx0cmV0dXJuIGEuZW5kX3NlY29uZCAtIGIuZW5kX3NlY29uZDtcclxuXHRcdH0gKTtcclxuXHJcblx0XHRyZXR1cm4gcGF5bG9hZDtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF9zZWxlY3Rpb25fZGF0ZXMoICRwYWdlLCByb3dzICkge1xyXG5cdFx0dmFyIGRhdGVzID0gW107XHJcblx0XHR2YXIgc2VlbiA9IHt9O1xyXG5cclxuXHRcdCQuZWFjaCggcm93cyB8fCBbXSwgZnVuY3Rpb24gKCByb3dJbmRleCwgcm93SWQgKSB7XHJcblx0XHRcdHZhciAkcm93ID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX3Jvd1tkYXRhLXdwYmMtdHMtcm93PVwiJyArIHJvd0lkICsgJ1wiXScgKTtcclxuXHRcdFx0dmFyIGRhdGUgPSAkcm93LmF0dHIoICdkYXRhLXdwYmMtdHMtZGF0ZScgKTtcclxuXHJcblx0XHRcdGlmICggZGF0ZSAmJiAhIHNlZW5bIGRhdGUgXSApIHtcclxuXHRcdFx0XHRzZWVuWyBkYXRlIF0gPSB0cnVlO1xyXG5cdFx0XHRcdGRhdGVzLnB1c2goIGRhdGUgKTtcclxuXHRcdFx0fVxyXG5cdFx0fSApO1xyXG5cclxuXHRcdGRhdGVzLnNvcnQoKTtcclxuXHRcdHJldHVybiBkYXRlcztcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF9hY3RpdmVfYm9va2luZ19zZWxlY3Rpb25fY29udGV4dCggJHBhZ2UgKSB7XHJcblx0XHR2YXIgaXRlbSA9IGFjdGl2ZVNlbGVjdGlvbklkID8gZ2V0X3NlbGVjdGlvbl9ieV9pZCggYWN0aXZlU2VsZWN0aW9uSWQgKSA6IG51bGw7XHJcblx0XHR2YXIgZGF0ZXM7XHJcblxyXG5cdFx0aWYgKCAhIGl0ZW0gJiYgMSA9PT0gc2VsZWN0aW9uUmFuZ2VzLmxlbmd0aCApIHtcclxuXHRcdFx0aXRlbSA9IHNlbGVjdGlvblJhbmdlc1swXTtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoICEgaXRlbSB8fCAhIGl0ZW0ucm93cyB8fCAhIGl0ZW0ucm93cy5sZW5ndGggKSB7XHJcblx0XHRcdHJldHVybiBudWxsO1xyXG5cdFx0fVxyXG5cclxuXHRcdGRhdGVzID0gZ2V0X3NlbGVjdGlvbl9kYXRlcyggJHBhZ2UsIGl0ZW0ucm93cyApO1xyXG5cdFx0aWYgKCAhIGRhdGVzLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuIG51bGw7XHJcblx0XHR9XHJcblxyXG5cdFx0cmV0dXJuIHtcclxuXHRcdFx0cmVzb3VyY2VfaWQ6IGdldF9jb250cm9sKCAkcGFnZSwgJ3Jlc291cmNlJyApLnZhbCgpIHx8ICcnLFxyXG5cdFx0XHRzZWxlY3RlZF9kYXRlOiBkYXRlc1swXSxcclxuXHRcdFx0c2VsZWN0ZWRfZGF0ZXM6IGRhdGVzLmpvaW4oICcsJyApLFxyXG5cdFx0XHRzZWxlY3RlZF90aW1lOiBtaW51dGVzX3RvX3RpbWUoIGl0ZW0uc3RhcnQgKSArICcgLSAnICsgbWludXRlc190b190aW1lKCBpdGVtLmVuZCApLFxyXG5cdFx0XHRzdGFydF9zZWNvbmQ6IGl0ZW0uc3RhcnQgKiA2MCxcclxuXHRcdFx0ZW5kX3NlY29uZDogaXRlbS5lbmQgKiA2MFxyXG5cdFx0fTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGNyZWF0ZV9ib29raW5nX2Zyb21fYWN0aXZlX3NlbGVjdGlvbiggJHBhZ2UgKSB7XHJcblx0XHR2YXIgc2V0dGluZ3MgPSB3aW5kb3cud3BiY19hdmFpbGFiaWxpdHlfdGltZXNsb3RzX3BhZ2UgfHwge307XHJcblx0XHR2YXIgbGFiZWxzID0gc2V0dGluZ3MuaTE4biB8fCB7fTtcclxuXHRcdHZhciBjb250ZXh0ID0gZ2V0X2FjdGl2ZV9ib29raW5nX3NlbGVjdGlvbl9jb250ZXh0KCAkcGFnZSApO1xyXG5cdFx0dmFyICRhZGRCb29raW5nTW9kYWwgPSAkKCAnI3dwYmNfbW9kYWxfX2FkZF9ib29raW5nX19zZWN0aW9uJyApO1xyXG5cclxuXHRcdGlmICggISBjb250ZXh0ICkge1xyXG5cdFx0XHRpZiAoIHdpbmRvdy53cGJjX2FkbWluX3Nob3dfbWVzc2FnZSApIHtcclxuXHRcdFx0XHR3cGJjX2FkbWluX3Nob3dfbWVzc2FnZSggbGFiZWxzLnNlbGVjdF9vbmVfc2xvdF9mb3JfYm9va2luZyB8fCAnU2VsZWN0IG9uZSB0aW1lIHJhbmdlIG9uIG9uZSBkYXRlIGZpcnN0LicsICd3YXJuaW5nJywgMzUwMCApO1xyXG5cdFx0XHR9XHJcblx0XHRcdHJldHVybiBmYWxzZTtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoXHJcblx0XHRcdCAgICdmdW5jdGlvbicgIT09IHR5cGVvZiB3aW5kb3cud3BiY19ib29fbGlzdGluZ19fY2xpY2tfX2FkZF9ib29raW5nX21vZGFsXHJcblx0XHRcdHx8ICEgJGFkZEJvb2tpbmdNb2RhbC5sZW5ndGhcclxuXHRcdFx0fHwgJ2Z1bmN0aW9uJyAhPT0gdHlwZW9mICRhZGRCb29raW5nTW9kYWwud3BiY19teV9tb2RhbFxyXG5cdFx0KSB7XHJcblx0XHRcdGlmICggd2luZG93LndwYmNfYWRtaW5fc2hvd19tZXNzYWdlICkge1xyXG5cdFx0XHRcdHdwYmNfYWRtaW5fc2hvd19tZXNzYWdlKCBsYWJlbHMuYWRkX2Jvb2tpbmdfbW9kYWxfbWlzc2luZyB8fCAnQWRkIEJvb2tpbmcgcG9wdXAgaXMgbm90IGF2YWlsYWJsZSBvbiB0aGlzIHBhZ2UuJywgJ3dhcm5pbmcnLCA1MDAwICk7XHJcblx0XHRcdH1cclxuXHRcdFx0cmV0dXJuIGZhbHNlO1xyXG5cdFx0fVxyXG5cclxuXHRcdGNsb3NlX3RpbWVfc2xvdHNfcG9wdXAoICRwYWdlLCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHdpbmRvdy53cGJjX2Jvb19saXN0aW5nX19jbGlja19fYWRkX2Jvb2tpbmdfbW9kYWwoIHtcclxuXHRcdFx0XHRtb2RlOiAnYWRkJyxcclxuXHRcdFx0XHRyZXNvdXJjZV9pZDogY29udGV4dC5yZXNvdXJjZV9pZCxcclxuXHRcdFx0XHRib29raW5nX2Zvcm06ICcnLFxyXG5cdFx0XHRcdHNlbGVjdGVkX2RhdGVzOiBjb250ZXh0LnNlbGVjdGVkX2RhdGVzLFxyXG5cdFx0XHRcdHNlbGVjdGVkX2RhdGU6IGNvbnRleHQuc2VsZWN0ZWRfZGF0ZSxcclxuXHRcdFx0XHRzZWxlY3RlZF90aW1lOiBjb250ZXh0LnNlbGVjdGVkX3RpbWUsXHJcblx0XHRcdFx0dGltZV9vdmVycmlkZV9lbmFibGVkOiAxLFxyXG5cdFx0XHRcdHRpbWVfb3ZlcnJpZGVfc291cmNlOiAndGltZXNfYXZhaWxhYmlsaXR5JyxcclxuXHRcdFx0XHR0aW1lX292ZXJyaWRlX3N0YXJ0OiBtaW51dGVzX3RvX3RpbWUoIGNvbnRleHQuc3RhcnRfc2Vjb25kIC8gNjAgKSxcclxuXHRcdFx0XHR0aW1lX292ZXJyaWRlX2VuZDogbWludXRlc190b190aW1lKCBjb250ZXh0LmVuZF9zZWNvbmQgLyA2MCApXHJcblx0XHRcdH0gKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHRyZXR1cm4gdHJ1ZTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGNsb25lX2RhdGUoIGRhdGUgKSB7XHJcblx0XHRyZXR1cm4gbmV3IERhdGUoIGRhdGUuZ2V0RnVsbFllYXIoKSwgZGF0ZS5nZXRNb250aCgpLCBkYXRlLmdldERhdGUoKSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gYWRkX2RheXMoIGRhdGUsIGRheXMgKSB7XHJcblx0XHR2YXIgbmV4dCA9IGNsb25lX2RhdGUoIGRhdGUgKTtcclxuXHRcdG5leHQuc2V0RGF0ZSggbmV4dC5nZXREYXRlKCkgKyBkYXlzICk7XHJcblx0XHRyZXR1cm4gbmV4dDtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGZvcm1hdF9pc29fZGF0ZSggZGF0ZSApIHtcclxuXHRcdHJldHVybiBkYXRlLmdldEZ1bGxZZWFyKCkgKyAnLScgKyBwYWRfMiggZGF0ZS5nZXRNb250aCgpICsgMSApICsgJy0nICsgcGFkXzIoIGRhdGUuZ2V0RGF0ZSgpICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBmb3JtYXRfcm93X2RhdGUoIGRhdGUgKSB7XHJcblx0XHR2YXIgZGF5cyA9IFsgJ1N1bicsICdNb24nLCAnVHVlJywgJ1dlZCcsICdUaHUnLCAnRnJpJywgJ1NhdCcgXTtcclxuXHRcdHZhciBtb250aHMgPSBbICdKYW4nLCAnRmViJywgJ01hcicsICdBcHInLCAnTWF5JywgJ0p1bicsICdKdWwnLCAnQXVnJywgJ1NlcCcsICdPY3QnLCAnTm92JywgJ0RlYycgXTtcclxuXHRcdHJldHVybiBkYXlzWyBkYXRlLmdldERheSgpIF0gKyAnICcgKyBtb250aHNbIGRhdGUuZ2V0TW9udGgoKSBdICsgJyAnICsgZGF0ZS5nZXREYXRlKCk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBmb3JtYXRfZGF0ZV9yYW5nZV9kaXNwbGF5KCBzdGFydERhdGUsIGVuZERhdGUgKSB7XHJcblx0XHRyZXR1cm4gJC5kYXRlcGljay5mb3JtYXREYXRlKCAnTSBkLCB5eScsIHN0YXJ0RGF0ZSApICsgJyAtICcgKyAkLmRhdGVwaWNrLmZvcm1hdERhdGUoICdNIGQsIHl5JywgZW5kRGF0ZSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gY2FjaGVfcm93X3RlbXBsYXRlcyggJHBhZ2UgKSB7XHJcblx0XHRpZiAoIHJvd1RlbXBsYXRlcy5sZW5ndGggKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHRcdHJvd1RlbXBsYXRlcyA9ICRwYWdlLmZpbmQoICcud3BiY190c19yb3cnICkuY2xvbmUoIGZhbHNlICkudG9BcnJheSgpO1xyXG5cdFx0JC5lYWNoKCByb3dUZW1wbGF0ZXMsIGZ1bmN0aW9uICggaW5kZXgsIHJvdyApIHtcclxuXHRcdFx0JCggcm93ICkuZmluZCggJy53cGJjX3RzX3NlbGVjdGlvbjpub3QoLndwYmNfdHNfc2VsZWN0aW9uX3RlbXBsYXRlKScgKS5yZW1vdmUoKTtcclxuXHRcdFx0JCggcm93ICkuZmluZCggJy53cGJjX3RzX3NlbGVjdGlvbl90ZW1wbGF0ZScgKS5yZW1vdmVDbGFzcyggJ2lzLXZpc2libGUgaXMtYWN0aXZlJyApLmF0dHIoICdoaWRkZW4nLCAnaGlkZGVuJyApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gZW5zdXJlX3Jvd19jb3VudCggJHBhZ2UsIGNvdW50ICkge1xyXG5cdFx0dmFyICRyb3dzV3JhcCA9ICRwYWdlLmZpbmQoICcud3BiY190c19yb3dzJyApO1xyXG5cdFx0dmFyICRyb3dzID0gJHJvd3NXcmFwLmZpbmQoICcud3BiY190c19yb3cnICk7XHJcblx0XHR2YXIgaTtcclxuXHRcdHZhciAkY2xvbmU7XHJcblxyXG5cdFx0Y291bnQgPSBNYXRoLm1heCggMSwgY291bnQgKTtcclxuXHRcdGNhY2hlX3Jvd190ZW1wbGF0ZXMoICRwYWdlICk7XHJcblxyXG5cdFx0aWYgKCAkcm93cy5sZW5ndGggPiBjb3VudCApIHtcclxuXHRcdFx0JHJvd3Muc2xpY2UoIGNvdW50ICkucmVtb3ZlKCk7XHJcblx0XHR9XHJcblxyXG5cdFx0Zm9yICggaSA9ICRyb3dzV3JhcC5maW5kKCAnLndwYmNfdHNfcm93JyApLmxlbmd0aDsgaSA8IGNvdW50OyBpKysgKSB7XHJcblx0XHRcdCRjbG9uZSA9ICQoIHJvd1RlbXBsYXRlc1sgaSAlIHJvd1RlbXBsYXRlcy5sZW5ndGggXSApLmNsb25lKCBmYWxzZSApO1xyXG5cdFx0XHQkY2xvbmUuZmluZCggJy53cGJjX3RzX3NlbGVjdGlvbjpub3QoLndwYmNfdHNfc2VsZWN0aW9uX3RlbXBsYXRlKScgKS5yZW1vdmUoKTtcclxuXHRcdFx0JGNsb25lLmZpbmQoICcud3BiY190c19zZWxlY3Rpb25fdGVtcGxhdGUnICkucmVtb3ZlQ2xhc3MoICdpcy12aXNpYmxlIGlzLWFjdGl2ZScgKS5hdHRyKCAnaGlkZGVuJywgJ2hpZGRlbicgKTtcclxuXHRcdFx0JHJvd3NXcmFwLmFwcGVuZCggJGNsb25lICk7XHJcblx0XHR9XHJcblxyXG5cdFx0JHJvd3NXcmFwLmZpbmQoICcud3BiY190c19yb3cnICkuZWFjaCggZnVuY3Rpb24gKCBpbmRleCApIHtcclxuXHRcdFx0JCggdGhpcyApLmF0dHIoICdkYXRhLXdwYmMtdHMtcm93JywgU3RyaW5nKCBpbmRleCApICk7XHJcblx0XHR9ICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiB1cGRhdGVfcm93c19mb3JfZGF0ZV9yYW5nZSggJHBhZ2UsIHN0YXJ0RGF0ZSwgZW5kRGF0ZSApIHtcclxuXHRcdHZhciBkYXlNcyA9IDI0ICogNjAgKiA2MCAqIDEwMDA7XHJcblx0XHR2YXIgZGF5c0NvdW50ID0gTWF0aC5yb3VuZCggKCBjbG9uZV9kYXRlKCBlbmREYXRlICkuZ2V0VGltZSgpIC0gY2xvbmVfZGF0ZSggc3RhcnREYXRlICkuZ2V0VGltZSgpICkgLyBkYXlNcyApICsgMTtcclxuXHJcblx0XHRkYXlzQ291bnQgPSBNYXRoLm1heCggMSwgZGF5c0NvdW50ICk7XHJcblx0XHRlbnN1cmVfcm93X2NvdW50KCAkcGFnZSwgZGF5c0NvdW50ICk7XHJcblxyXG5cdFx0JHBhZ2UuZmluZCggJy53cGJjX3RzX3JvdycgKS5lYWNoKCBmdW5jdGlvbiAoIGluZGV4ICkge1xyXG5cdFx0XHR2YXIgcm93RGF0ZSA9IGFkZF9kYXlzKCBzdGFydERhdGUsIGluZGV4ICk7XHJcblx0XHRcdCQoIHRoaXMgKVxyXG5cdFx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLXRzLWRhdGUnLCBmb3JtYXRfaXNvX2RhdGUoIHJvd0RhdGUgKSApXHJcblx0XHRcdFx0LmZpbmQoICcud3BiY190c19yb3dfbGFiZWxfdGV4dCcgKS50ZXh0KCBmb3JtYXRfcm93X2RhdGUoIHJvd0RhdGUgKSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdHNlbGVjdGlvblJhbmdlcyA9ICQuZ3JlcCggc2VsZWN0aW9uUmFuZ2VzLCBmdW5jdGlvbiAoIGl0ZW0gKSB7XHJcblx0XHRcdGl0ZW0ucm93cyA9ICQuZ3JlcCggaXRlbS5yb3dzLCBmdW5jdGlvbiAoIHJvd0lkICkge1xyXG5cdFx0XHRcdHJldHVybiAkcGFnZS5maW5kKCAnLndwYmNfdHNfcm93W2RhdGEtd3BiYy10cy1yb3c9XCInICsgcm93SWQgKyAnXCJdJyApLmxlbmd0aCA+IDA7XHJcblx0XHRcdH0gKTtcclxuXHRcdFx0cmV0dXJuIGl0ZW0ucm93cy5sZW5ndGggPiAwO1xyXG5cdFx0fSApO1xyXG5cdFx0Y2Fub25pY2FsaXplX3NlbGVjdGlvbnMoIGFjdGl2ZVNlbGVjdGlvbklkICk7XHJcblxyXG5cdFx0cG9zaXRpb25fYmFycyggJHBhZ2UuZmluZCggJy53cGJjX3RzX2dyaWQnICkgKTtcclxuXHRcdHJlbmRlcl9zZWxlY3Rpb25zKCAkcGFnZSApO1xyXG5cdFx0c3luY19mbG9hdGluZ19oZWFkZXIoICRwYWdlICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBwYXJzZV9kYXRlcGlja19zZWxlY3Rpb24oIHN0cmluZ0RhdGVzLCBqc0RhdGVzQXJyICkge1xyXG5cdFx0dmFyIGRhdGVzID0gW107XHJcblx0XHR2YXIgcGFydHM7XHJcblx0XHR2YXIgc3RhcnQ7XHJcblx0XHR2YXIgZW5kO1xyXG5cclxuXHRcdGlmICgganNEYXRlc0FyciAmJiBBcnJheS5pc0FycmF5KCBqc0RhdGVzQXJyLnJhbmdlICkgKSB7XHJcblx0XHRcdGRhdGVzID0ganNEYXRlc0Fyci5yYW5nZTtcclxuXHRcdH0gZWxzZSBpZiAoIGpzRGF0ZXNBcnIgJiYgQXJyYXkuaXNBcnJheSgganNEYXRlc0Fyci5tdWx0aXBsZSApICkge1xyXG5cdFx0XHRkYXRlcyA9IGpzRGF0ZXNBcnIubXVsdGlwbGU7XHJcblx0XHR9IGVsc2UgaWYgKCBBcnJheS5pc0FycmF5KCBqc0RhdGVzQXJyICkgKSB7XHJcblx0XHRcdGRhdGVzID0ganNEYXRlc0FycjtcclxuXHRcdH1cclxuXHJcblx0XHRkYXRlcyA9ICQuZ3JlcCggZGF0ZXMsIGZ1bmN0aW9uICggZGF0ZSApIHtcclxuXHRcdFx0cmV0dXJuIGRhdGUgaW5zdGFuY2VvZiBEYXRlICYmICEgaXNOYU4oIGRhdGUuZ2V0VGltZSgpICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0aWYgKCBkYXRlcy5sZW5ndGggKSB7XHJcblx0XHRcdGRhdGVzLnNvcnQoIGZ1bmN0aW9uICggYSwgYiApIHtcclxuXHRcdFx0XHRyZXR1cm4gY2xvbmVfZGF0ZSggYSApLmdldFRpbWUoKSAtIGNsb25lX2RhdGUoIGIgKS5nZXRUaW1lKCk7XHJcblx0XHRcdH0gKTtcclxuXHJcblx0XHRcdHJldHVybiB7XHJcblx0XHRcdFx0c3RhcnQ6IGNsb25lX2RhdGUoIGRhdGVzWzBdICksXHJcblx0XHRcdFx0ZW5kOiBjbG9uZV9kYXRlKCBkYXRlc1sgZGF0ZXMubGVuZ3RoIC0gMSBdIClcclxuXHRcdFx0fTtcclxuXHRcdH1cclxuXHJcblx0XHRwYXJ0cyA9IFN0cmluZyggc3RyaW5nRGF0ZXMgfHwgJycgKS5zcGxpdCggJyAtICcgKTtcclxuXHRcdHN0YXJ0ID0gcGFyc2VfZGF0ZV90ZXh0KCBwYXJ0c1swXSApO1xyXG5cdFx0ZW5kID0gcGFyc2VfZGF0ZV90ZXh0KCBwYXJ0c1sxXSB8fCBwYXJ0c1swXSApO1xyXG5cclxuXHRcdGlmICggc3RhcnQgJiYgZW5kICkge1xyXG5cdFx0XHRyZXR1cm4ge1xyXG5cdFx0XHRcdHN0YXJ0OiBzdGFydCxcclxuXHRcdFx0XHRlbmQ6IGVuZFxyXG5cdFx0XHR9O1xyXG5cdFx0fVxyXG5cclxuXHRcdHJldHVybiBudWxsO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gZ2V0X2RhdGVwaWNrX3NlbGVjdGVkX3JhbmdlKCAkZGF0ZSApIHtcclxuXHRcdHZhciBpbnN0O1xyXG5cclxuXHRcdGlmICggISAkLmRhdGVwaWNrIHx8ICdmdW5jdGlvbicgIT09IHR5cGVvZiAkLmRhdGVwaWNrLl9nZXRJbnN0IHx8ICEgJGRhdGUubGVuZ3RoICkge1xyXG5cdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdH1cclxuXHJcblx0XHRpbnN0ID0gJC5kYXRlcGljay5fZ2V0SW5zdCggJGRhdGVbMF0gKTtcclxuXHRcdGlmICggISBpbnN0ICkge1xyXG5cdFx0XHRyZXR1cm4gbnVsbDtcclxuXHRcdH1cclxuXHJcblx0XHRyZXR1cm4gcGFyc2VfZGF0ZXBpY2tfc2VsZWN0aW9uKCAkZGF0ZS52YWwoKSwgJC5kYXRlcGljay5fZ2V0RGF0ZSggaW5zdCApICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBhcHBseV9kYXRlX3JhbmdlX3NlbGVjdGlvbiggJHBhZ2UsIHJhbmdlLCBvcHRpb25zICkge1xyXG5cdFx0dmFyICRkYXRlID0gZ2V0X2NvbnRyb2woICRwYWdlLCAnZGF0ZV9yYW5nZScgKTtcclxuXHRcdHZhciBzdGFydERhdGU7XHJcblx0XHR2YXIgZW5kRGF0ZTtcclxuXHRcdHZhciBzdGFydElzbztcclxuXHRcdHZhciBlbmRJc287XHJcblx0XHR2YXIgY3VycmVudEtleTtcclxuXHRcdHZhciBuZXh0S2V5O1xyXG5cclxuXHRcdG9wdGlvbnMgPSBvcHRpb25zIHx8IHt9O1xyXG5cclxuXHRcdGlmICggISByYW5nZSB8fCAhIHJhbmdlLnN0YXJ0IHx8ICEgcmFuZ2UuZW5kICkge1xyXG5cdFx0XHRyZXR1cm4gZmFsc2U7XHJcblx0XHR9XHJcblxyXG5cdFx0c3RhcnREYXRlID0gY2xvbmVfZGF0ZSggcmFuZ2Uuc3RhcnQgKTtcclxuXHRcdGVuZERhdGUgPSBjbG9uZV9kYXRlKCByYW5nZS5lbmQgKTtcclxuXHJcblx0XHRpZiAoIHN0YXJ0RGF0ZS5nZXRUaW1lKCkgPiBlbmREYXRlLmdldFRpbWUoKSApIHtcclxuXHRcdFx0cmFuZ2UgPSBzdGFydERhdGU7XHJcblx0XHRcdHN0YXJ0RGF0ZSA9IGVuZERhdGU7XHJcblx0XHRcdGVuZERhdGUgPSByYW5nZTtcclxuXHRcdH1cclxuXHJcblx0XHRzdGFydElzbyA9IGZvcm1hdF9pc29fZGF0ZSggc3RhcnREYXRlICk7XHJcblx0XHRlbmRJc28gPSBmb3JtYXRfaXNvX2RhdGUoIGVuZERhdGUgKTtcclxuXHRcdGN1cnJlbnRLZXkgPSAkZGF0ZS5hdHRyKCAnZGF0YS13cGJjLXRzLXN0YXJ0JyApICsgJzonICsgJGRhdGUuYXR0ciggJ2RhdGEtd3BiYy10cy1lbmQnICk7XHJcblx0XHRuZXh0S2V5ID0gc3RhcnRJc28gKyAnOicgKyBlbmRJc287XHJcblxyXG5cdFx0aWYgKCBjdXJyZW50S2V5ID09PSBuZXh0S2V5ICkge1xyXG5cdFx0XHQkZGF0ZS52YWwoIGZvcm1hdF9kYXRlX3JhbmdlX2Rpc3BsYXkoIHN0YXJ0RGF0ZSwgZW5kRGF0ZSApICk7XHJcblx0XHRcdGlmICggb3B0aW9ucy5mb3JjZV9yZWxvYWQgKSB7XHJcblx0XHRcdFx0bG9hZF9ibG9ja2VkX2ludGVydmFscyggJHBhZ2UgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm4gZmFsc2U7XHJcblx0XHR9XHJcblxyXG5cdFx0JGRhdGVcclxuXHRcdFx0LmF0dHIoICdkYXRhLXdwYmMtdHMtc3RhcnQnLCBzdGFydElzbyApXHJcblx0XHRcdC5hdHRyKCAnZGF0YS13cGJjLXRzLWVuZCcsIGVuZElzbyApXHJcblx0XHRcdC52YWwoIGZvcm1hdF9kYXRlX3JhbmdlX2Rpc3BsYXkoIHN0YXJ0RGF0ZSwgZW5kRGF0ZSApICk7XHJcblxyXG5cdFx0dXBkYXRlX3Jvd3NfZm9yX2RhdGVfcmFuZ2UoICRwYWdlLCBzdGFydERhdGUsIGVuZERhdGUgKTtcclxuXHRcdGxvYWRfYmxvY2tlZF9pbnRlcnZhbHMoICRwYWdlICk7XHJcblxyXG5cdFx0cmV0dXJuIHRydWU7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzeW5jX2RhdGVfcmFuZ2VfZnJvbV9pbnB1dCggJHBhZ2UgKSB7XHJcblx0XHR2YXIgJGRhdGUgPSBnZXRfY29udHJvbCggJHBhZ2UsICdkYXRlX3JhbmdlJyApO1xyXG5cdFx0dmFyIHJhbmdlID0gZ2V0X2RhdGVwaWNrX3NlbGVjdGVkX3JhbmdlKCAkZGF0ZSApIHx8IHBhcnNlX2RhdGVwaWNrX3NlbGVjdGlvbiggJGRhdGUudmFsKCksIG51bGwgKTtcclxuXHJcblx0XHRhcHBseV9kYXRlX3JhbmdlX3NlbGVjdGlvbiggJHBhZ2UsIHJhbmdlICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBnZXRfZGF0ZV9yYW5nZV9mcm9tX2RhdGFfYXR0cnMoICRwYWdlICkge1xyXG5cdFx0dmFyICRkYXRlID0gZ2V0X2NvbnRyb2woICRwYWdlLCAnZGF0ZV9yYW5nZScgKTtcclxuXHRcdHZhciBzdGFydERhdGUgPSBwYXJzZV9kYXRlX3RleHQoICRkYXRlLmF0dHIoICdkYXRhLXdwYmMtdHMtc3RhcnQnICkgKTtcclxuXHRcdHZhciBlbmREYXRlID0gcGFyc2VfZGF0ZV90ZXh0KCAkZGF0ZS5hdHRyKCAnZGF0YS13cGJjLXRzLWVuZCcgKSApO1xyXG5cclxuXHRcdGlmICggc3RhcnREYXRlICYmIGVuZERhdGUgKSB7XHJcblx0XHRcdHJldHVybiB7XHJcblx0XHRcdFx0c3RhcnQ6IHN0YXJ0RGF0ZSxcclxuXHRcdFx0XHRlbmQ6IGVuZERhdGVcclxuXHRcdFx0fTtcclxuXHRcdH1cclxuXHJcblx0XHRyZXR1cm4gbnVsbDtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGdldF9jdXJyZW50X2RhdGVfcmFuZ2UoICRwYWdlICkge1xyXG5cdFx0dmFyICRkYXRlID0gZ2V0X2NvbnRyb2woICRwYWdlLCAnZGF0ZV9yYW5nZScgKTtcclxuXHRcdHZhciByYW5nZSA9IGdldF9kYXRlX3JhbmdlX2Zyb21fZGF0YV9hdHRycyggJHBhZ2UgKSB8fCBwYXJzZV9kYXRlcGlja19zZWxlY3Rpb24oICRkYXRlLnZhbCgpLCBudWxsICk7XHJcblxyXG5cdFx0aWYgKCByYW5nZSApIHtcclxuXHRcdFx0cmV0dXJuIHJhbmdlO1xyXG5cdFx0fVxyXG5cclxuXHRcdHJldHVybiB7XHJcblx0XHRcdHN0YXJ0OiBwYXJzZV9kYXRlX3RleHQoICRkYXRlLmF0dHIoICdkYXRhLXdwYmMtdHMtc3RhcnQnICkgKSxcclxuXHRcdFx0ZW5kOiBwYXJzZV9kYXRlX3RleHQoICRkYXRlLmF0dHIoICdkYXRhLXdwYmMtdHMtZW5kJyApIClcclxuXHRcdH07XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBzaGlmdF9kYXRlX3JhbmdlKCAkcGFnZSwgZGlyZWN0aW9uICkge1xyXG5cdFx0dmFyIHJhbmdlID0gZ2V0X2N1cnJlbnRfZGF0ZV9yYW5nZSggJHBhZ2UgKTtcclxuXHRcdHZhciBkYXlNcyA9IDI0ICogNjAgKiA2MCAqIDEwMDA7XHJcblx0XHR2YXIgZGF5c0NvdW50O1xyXG5cdFx0dmFyIHNoaWZ0O1xyXG5cclxuXHRcdGlmICggISByYW5nZSB8fCAhIHJhbmdlLnN0YXJ0IHx8ICEgcmFuZ2UuZW5kICkge1xyXG5cdFx0XHRyZXR1cm4gZmFsc2U7XHJcblx0XHR9XHJcblxyXG5cdFx0ZGF5c0NvdW50ID0gTWF0aC5yb3VuZCggKCBjbG9uZV9kYXRlKCByYW5nZS5lbmQgKS5nZXRUaW1lKCkgLSBjbG9uZV9kYXRlKCByYW5nZS5zdGFydCApLmdldFRpbWUoKSApIC8gZGF5TXMgKSArIDE7XHJcblx0XHRzaGlmdCA9IE1hdGgubWF4KCAxLCBkYXlzQ291bnQgKSAqICggJ3ByZXYnID09PSBkaXJlY3Rpb24gPyAtMSA6IDEgKTtcclxuXHJcblx0XHRjbGVhcl9zZWxlY3Rpb24oICRwYWdlICk7XHJcblx0XHRyZXR1cm4gYXBwbHlfZGF0ZV9yYW5nZV9zZWxlY3Rpb24oICRwYWdlLCB7XHJcblx0XHRcdHN0YXJ0OiBhZGRfZGF5cyggcmFuZ2Uuc3RhcnQsIHNoaWZ0ICksXHJcblx0XHRcdGVuZDogYWRkX2RheXMoIHJhbmdlLmVuZCwgc2hpZnQgKVxyXG5cdFx0fSwge1xyXG5cdFx0XHRmb3JjZV9yZWxvYWQ6IHRydWVcclxuXHRcdH0gKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHBhcnNlX2RhdGVfdGV4dCggdGV4dCApIHtcclxuXHRcdHZhciBwYXJzZWQ7XHJcblx0XHR2YXIgc3FsTWF0Y2g7XHJcblxyXG5cdFx0dGV4dCA9IHRyaW1fdGV4dCggdGV4dCApO1xyXG5cdFx0aWYgKCAhIHRleHQgKSB7XHJcblx0XHRcdHJldHVybiBudWxsO1xyXG5cdFx0fVxyXG5cclxuXHRcdHNxbE1hdGNoID0gdGV4dC5tYXRjaCggL14oXFxkezR9KS0oXFxkezJ9KS0oXFxkezJ9KS8gKTtcclxuXHRcdGlmICggc3FsTWF0Y2ggKSB7XHJcblx0XHRcdHJldHVybiBuZXcgRGF0ZSggcGFyc2VJbnQoIHNxbE1hdGNoWzFdLCAxMCApLCBwYXJzZUludCggc3FsTWF0Y2hbMl0sIDEwICkgLSAxLCBwYXJzZUludCggc3FsTWF0Y2hbM10sIDEwICkgKTtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoICQuZGF0ZXBpY2sgJiYgJ2Z1bmN0aW9uJyA9PT0gdHlwZW9mICQuZGF0ZXBpY2sucGFyc2VEYXRlICkge1xyXG5cdFx0XHR0cnkge1xyXG5cdFx0XHRcdHBhcnNlZCA9ICQuZGF0ZXBpY2sucGFyc2VEYXRlKCAnTSBkLCB5eScsIHRleHQgKTtcclxuXHRcdFx0fSBjYXRjaCAoIGVycm9yICkge1xyXG5cdFx0XHRcdHBhcnNlZCA9IG51bGw7XHJcblx0XHRcdH1cclxuXHRcdH1cclxuXHJcblx0XHRpZiAoICEgcGFyc2VkICkge1xyXG5cdFx0XHRwYXJzZWQgPSBuZXcgRGF0ZSggdGV4dCApO1xyXG5cdFx0fVxyXG5cclxuXHRcdHJldHVybiBwYXJzZWQgaW5zdGFuY2VvZiBEYXRlICYmICEgaXNOYU4oIHBhcnNlZC5nZXRUaW1lKCkgKSA/IGNsb25lX2RhdGUoIHBhcnNlZCApIDogbnVsbDtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHNldF90aW1lX3Nsb3RzX2NvbnRleHQoIGNvbnRleHQsIG9wdGlvbnMgKSB7XHJcblx0XHR2YXIgJGNvbnRleHQgPSBjb250ZXh0ID8gJCggY29udGV4dCApIDogJCggZG9jdW1lbnQgKTtcclxuXHRcdHZhciAkcGFnZSA9ICRjb250ZXh0LmlzKCAnLndwYmNfdHNfcGFnZScgKSA/ICRjb250ZXh0IDogJGNvbnRleHQuZmluZCggJy53cGJjX3RzX3BhZ2UnICkuZmlyc3QoKTtcclxuXHRcdHZhciBzdGFydERhdGU7XHJcblx0XHR2YXIgZW5kRGF0ZTtcclxuXHRcdHZhciByZXNvdXJjZUNoYW5nZWQgPSBmYWxzZTtcclxuXHRcdHZhciByYW5nZUNoYW5nZWQgPSBmYWxzZTtcclxuXHJcblx0XHRvcHRpb25zID0gb3B0aW9ucyB8fCB7fTtcclxuXHJcblx0XHRpZiAoICEgJHBhZ2UubGVuZ3RoICkge1xyXG5cdFx0XHRyZXR1cm4gZmFsc2U7XHJcblx0XHR9XHJcblxyXG5cdFx0aW5pdF90aW1lX3Nsb3RzX3BhZ2UoICRwYWdlLCB0cnVlICk7XHJcblxyXG5cdFx0aWYgKCBvcHRpb25zLnJlc291cmNlX2lkICkge1xyXG5cdFx0XHRyZXNvdXJjZUNoYW5nZWQgPSBTdHJpbmcoIGdldF9jb250cm9sKCAkcGFnZSwgJ3Jlc291cmNlJyApLnZhbCgpICkgIT09IFN0cmluZyggb3B0aW9ucy5yZXNvdXJjZV9pZCApO1xyXG5cdFx0XHRnZXRfY29udHJvbCggJHBhZ2UsICdyZXNvdXJjZScgKS52YWwoIFN0cmluZyggb3B0aW9ucy5yZXNvdXJjZV9pZCApICk7XHJcblx0XHR9XHJcblxyXG5cdFx0c3RhcnREYXRlID0gcGFyc2VfZGF0ZV90ZXh0KCBvcHRpb25zLmRhdGVfc3RhcnQgKTtcclxuXHRcdGVuZERhdGUgPSBwYXJzZV9kYXRlX3RleHQoIG9wdGlvbnMuZGF0ZV9lbmQgKSB8fCBzdGFydERhdGU7XHJcblxyXG5cdFx0aWYgKCBzdGFydERhdGUgJiYgZW5kRGF0ZSApIHtcclxuXHRcdFx0Y2xlYXJfc2VsZWN0aW9uKCAkcGFnZSApO1xyXG5cdFx0XHRyYW5nZUNoYW5nZWQgPSBhcHBseV9kYXRlX3JhbmdlX3NlbGVjdGlvbiggJHBhZ2UsIHtcclxuXHRcdFx0XHRzdGFydDogc3RhcnREYXRlLFxyXG5cdFx0XHRcdGVuZDogZW5kRGF0ZVxyXG5cdFx0XHR9ICk7XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCByZXNvdXJjZUNoYW5nZWQgJiYgcmFuZ2VDaGFuZ2VkICkge1xyXG5cdFx0XHRyZXR1cm4gdHJ1ZTtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIHJlc291cmNlQ2hhbmdlZCB8fCAhIHJhbmdlQ2hhbmdlZCApIHtcclxuXHRcdFx0bG9hZF9ibG9ja2VkX2ludGVydmFscyggJHBhZ2UgKTtcclxuXHRcdH1cclxuXHJcblx0XHRyZXR1cm4gdHJ1ZTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHJvd19mcm9tX3BvaW50ZXIoICRwYWdlLCBldmVudCApIHtcclxuXHRcdHZhciBvcmlnaW5hbCA9IGV2ZW50Lm9yaWdpbmFsRXZlbnQgfHwgZXZlbnQ7XHJcblx0XHR2YXIgcG9pbnQgPSBvcmlnaW5hbC50b3VjaGVzICYmIG9yaWdpbmFsLnRvdWNoZXMubGVuZ3RoID8gb3JpZ2luYWwudG91Y2hlc1swXSA6IG9yaWdpbmFsO1xyXG5cdFx0dmFyIGVsID0gZG9jdW1lbnQuZWxlbWVudEZyb21Qb2ludCggcG9pbnQuY2xpZW50WCwgcG9pbnQuY2xpZW50WSApO1xyXG5cdFx0dmFyICRyb3cgPSAkKCBlbCApLmNsb3Nlc3QoICcud3BiY190c19yb3cnICk7XHJcblxyXG5cdFx0aWYgKCAhICRyb3cubGVuZ3RoIHx8ICEgJC5jb250YWlucyggJHBhZ2VbMF0sICRyb3dbMF0gKSApIHtcclxuXHRcdFx0cmV0dXJuIG51bGw7XHJcblx0XHR9XHJcblxyXG5cdFx0cmV0dXJuICRyb3cuYXR0ciggJ2RhdGEtd3BiYy10cy1yb3cnICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBtaW51dGVfZnJvbV9wb2ludGVyKCBldmVudCwgJGxhbmUgKSB7XHJcblx0XHR2YXIgb3JpZ2luYWwgPSBldmVudC5vcmlnaW5hbEV2ZW50IHx8IGV2ZW50O1xyXG5cdFx0dmFyIHBvaW50ID0gb3JpZ2luYWwudG91Y2hlcyAmJiBvcmlnaW5hbC50b3VjaGVzLmxlbmd0aCA/IG9yaWdpbmFsLnRvdWNoZXNbMF0gOiBvcmlnaW5hbDtcclxuXHRcdHZhciAkZ3JpZCA9ICRsYW5lLmNsb3Nlc3QoICcud3BiY190c19ncmlkJyApO1xyXG5cdFx0dmFyIGNvbmZpZyA9IGdldF9ncmlkX2NvbmZpZyggJGdyaWQgKTtcclxuXHRcdHZhciByZWN0ID0gJGxhbmVbMF0uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XHJcblx0XHR2YXIgcmF0aW8gPSAoIHBvaW50LmNsaWVudFggLSByZWN0LmxlZnQgKSAvIHJlY3Qud2lkdGg7XHJcblx0XHR2YXIgbWludXRlID0gY29uZmlnLnN0YXJ0ICsgcmF0aW8gKiAoIGNvbmZpZy5lbmQgLSBjb25maWcuc3RhcnQgKTtcclxuXHJcblx0XHRyZXR1cm4gY2xhbXAoIHNuYXBfbWludXRlKCBtaW51dGUsIGNvbmZpZy5zdGVwICksIGNvbmZpZy5zdGFydCwgY29uZmlnLmVuZCApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gY3JlYXRlX3NlbGVjdGlvbiggJHBhZ2UsIHJvd3MsIHN0YXJ0LCBlbmQgKSB7XHJcblx0XHR2YXIgJGdyaWQgPSAkcGFnZS5maW5kKCAnLndwYmNfdHNfZ3JpZCcgKTtcclxuXHRcdHZhciBjb25maWcgPSBnZXRfZ3JpZF9jb25maWcoICRncmlkICk7XHJcblx0XHR2YXIgcmFuZ2UgPSBub3JtYWxpemVfc2VsZWN0aW9uX3JhbmdlKCBzdGFydCwgZW5kLCBjb25maWcgKTtcclxuXHRcdHZhciBpdGVtID0ge1xyXG5cdFx0XHRpZDogJ3NlbGVjdGlvbl8nICsgbmV4dFNlbGVjdGlvbklkKyssXHJcblx0XHRcdHN0YXJ0OiByYW5nZS5zdGFydCxcclxuXHRcdFx0ZW5kOiByYW5nZS5lbmQsXHJcblx0XHRcdHJvd3M6IHJvd3Muc2xpY2UoIDAgKVxyXG5cdFx0fTtcclxuXHJcblx0XHRzZWxlY3Rpb25SYW5nZXMucHVzaCggaXRlbSApO1xyXG5cdFx0YWN0aXZlU2VsZWN0aW9uSWQgPSBpdGVtLmlkO1xyXG5cdFx0Y2Fub25pY2FsaXplX3NlbGVjdGlvbnMoIGl0ZW0uaWQgKTtcclxuXHRcdHJlbmRlcl9zZWxlY3Rpb25zKCAkcGFnZSApO1xyXG5cdFx0cmV0dXJuIGdldF9zZWxlY3Rpb25fYnlfaWQoIGFjdGl2ZVNlbGVjdGlvbklkICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiB1cGRhdGVfc2VsZWN0aW9uKCAkcGFnZSwgc2VsZWN0aW9uSWQsIHJvd3MsIHN0YXJ0LCBlbmQgKSB7XHJcblx0XHR2YXIgJGdyaWQgPSAkcGFnZS5maW5kKCAnLndwYmNfdHNfZ3JpZCcgKTtcclxuXHRcdHZhciBjb25maWcgPSBnZXRfZ3JpZF9jb25maWcoICRncmlkICk7XHJcblx0XHR2YXIgcmFuZ2UgPSBub3JtYWxpemVfc2VsZWN0aW9uX3JhbmdlKCBzdGFydCwgZW5kLCBjb25maWcgKTtcclxuXHRcdHZhciBpdGVtID0gZ2V0X3NlbGVjdGlvbl9ieV9pZCggc2VsZWN0aW9uSWQgKTtcclxuXHJcblx0XHRpZiAoICEgaXRlbSApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGl0ZW0uc3RhcnQgPSByYW5nZS5zdGFydDtcclxuXHRcdGl0ZW0uZW5kID0gcmFuZ2UuZW5kO1xyXG5cdFx0aXRlbS5yb3dzID0gcm93cy5zbGljZSggMCApO1xyXG5cdFx0Y2Fub25pY2FsaXplX3NlbGVjdGlvbnMoIHNlbGVjdGlvbklkICk7XHJcblx0XHRyZW5kZXJfc2VsZWN0aW9ucyggJHBhZ2UgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGNhbm9uaWNhbGl6ZV9zZWxlY3Rpb25zKCBwcmVmZXJyZWRBY3RpdmVJZCApIHtcclxuXHRcdHZhciBpbnRlcnZhbHMgPSBbXTtcclxuXHRcdHZhciBtZXJnZWQgPSBbXTtcclxuXHRcdHZhciBncm91cHMgPSBbXTtcclxuXHRcdHZhciBuZXdBY3RpdmVJZCA9ICcnO1xyXG5cclxuXHRcdCQuZWFjaCggc2VsZWN0aW9uUmFuZ2VzLCBmdW5jdGlvbiAoIGluZGV4LCBpdGVtICkge1xyXG5cdFx0XHQkLmVhY2goIGl0ZW0ucm93cywgZnVuY3Rpb24gKCByb3dJbmRleCwgcm93SWQgKSB7XHJcblx0XHRcdFx0aW50ZXJ2YWxzLnB1c2goIHtcclxuXHRcdFx0XHRcdHJvdzogcGFyc2VJbnQoIHJvd0lkLCAxMCApLFxyXG5cdFx0XHRcdFx0c3RhcnQ6IGl0ZW0uc3RhcnQsXHJcblx0XHRcdFx0XHRlbmQ6IGl0ZW0uZW5kLFxyXG5cdFx0XHRcdFx0YWN0aXZlOiBpdGVtLmlkID09PSBwcmVmZXJyZWRBY3RpdmVJZCB8fCBpdGVtLmlkID09PSBhY3RpdmVTZWxlY3Rpb25JZFxyXG5cdFx0XHRcdH0gKTtcclxuXHRcdFx0fSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdGludGVydmFscy5zb3J0KCBmdW5jdGlvbiAoIGEsIGIgKSB7XHJcblx0XHRcdGlmICggYS5yb3cgIT09IGIucm93ICkge1xyXG5cdFx0XHRcdHJldHVybiBhLnJvdyAtIGIucm93O1xyXG5cdFx0XHR9XHJcblx0XHRcdGlmICggYS5zdGFydCAhPT0gYi5zdGFydCApIHtcclxuXHRcdFx0XHRyZXR1cm4gYS5zdGFydCAtIGIuc3RhcnQ7XHJcblx0XHRcdH1cclxuXHRcdFx0cmV0dXJuIGEuZW5kIC0gYi5lbmQ7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JC5lYWNoKCBpbnRlcnZhbHMsIGZ1bmN0aW9uICggaW5kZXgsIGl0ZW0gKSB7XHJcblx0XHRcdHZhciBsYXN0ID0gbWVyZ2VkWyBtZXJnZWQubGVuZ3RoIC0gMSBdO1xyXG5cclxuXHRcdFx0aWYgKCBsYXN0ICYmIGxhc3Qucm93ID09PSBpdGVtLnJvdyAmJiBpdGVtLnN0YXJ0IDw9IGxhc3QuZW5kICkge1xyXG5cdFx0XHRcdGxhc3QuZW5kID0gTWF0aC5tYXgoIGxhc3QuZW5kLCBpdGVtLmVuZCApO1xyXG5cdFx0XHRcdGxhc3QuYWN0aXZlID0gbGFzdC5hY3RpdmUgfHwgaXRlbS5hY3RpdmU7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRtZXJnZWQucHVzaCgge1xyXG5cdFx0XHRcdHJvdzogaXRlbS5yb3csXHJcblx0XHRcdFx0c3RhcnQ6IGl0ZW0uc3RhcnQsXHJcblx0XHRcdFx0ZW5kOiBpdGVtLmVuZCxcclxuXHRcdFx0XHRhY3RpdmU6IGl0ZW0uYWN0aXZlXHJcblx0XHRcdH0gKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHRtZXJnZWQuc29ydCggZnVuY3Rpb24gKCBhLCBiICkge1xyXG5cdFx0XHRpZiAoIGEuc3RhcnQgIT09IGIuc3RhcnQgKSB7XHJcblx0XHRcdFx0cmV0dXJuIGEuc3RhcnQgLSBiLnN0YXJ0O1xyXG5cdFx0XHR9XHJcblx0XHRcdGlmICggYS5lbmQgIT09IGIuZW5kICkge1xyXG5cdFx0XHRcdHJldHVybiBhLmVuZCAtIGIuZW5kO1xyXG5cdFx0XHR9XHJcblx0XHRcdHJldHVybiBhLnJvdyAtIGIucm93O1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCQuZWFjaCggbWVyZ2VkLCBmdW5jdGlvbiAoIGluZGV4LCBpdGVtICkge1xyXG5cdFx0XHR2YXIgbGFzdCA9IGdyb3Vwc1sgZ3JvdXBzLmxlbmd0aCAtIDEgXTtcclxuXHJcblx0XHRcdGlmICggbGFzdCAmJiBsYXN0LnN0YXJ0ID09PSBpdGVtLnN0YXJ0ICYmIGxhc3QuZW5kID09PSBpdGVtLmVuZCAmJiBsYXN0Lmxhc3RSb3cgKyAxID09PSBpdGVtLnJvdyApIHtcclxuXHRcdFx0XHRsYXN0LnJvd3MucHVzaCggU3RyaW5nKCBpdGVtLnJvdyApICk7XHJcblx0XHRcdFx0bGFzdC5sYXN0Um93ID0gaXRlbS5yb3c7XHJcblx0XHRcdFx0bGFzdC5hY3RpdmUgPSBsYXN0LmFjdGl2ZSB8fCBpdGVtLmFjdGl2ZTtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGdyb3Vwcy5wdXNoKCB7XHJcblx0XHRcdFx0c3RhcnQ6IGl0ZW0uc3RhcnQsXHJcblx0XHRcdFx0ZW5kOiBpdGVtLmVuZCxcclxuXHRcdFx0XHRyb3dzOiBbIFN0cmluZyggaXRlbS5yb3cgKSBdLFxyXG5cdFx0XHRcdGxhc3RSb3c6IGl0ZW0ucm93LFxyXG5cdFx0XHRcdGFjdGl2ZTogaXRlbS5hY3RpdmVcclxuXHRcdFx0fSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdHNlbGVjdGlvblJhbmdlcyA9ICQubWFwKCBncm91cHMsIGZ1bmN0aW9uICggaXRlbSApIHtcclxuXHRcdFx0dmFyIGlkID0gJ3NlbGVjdGlvbl8nICsgbmV4dFNlbGVjdGlvbklkKys7XHJcblxyXG5cdFx0XHRpZiAoIGl0ZW0uYWN0aXZlICYmICEgbmV3QWN0aXZlSWQgKSB7XHJcblx0XHRcdFx0bmV3QWN0aXZlSWQgPSBpZDtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0cmV0dXJuIHtcclxuXHRcdFx0XHRpZDogaWQsXHJcblx0XHRcdFx0c3RhcnQ6IGl0ZW0uc3RhcnQsXHJcblx0XHRcdFx0ZW5kOiBpdGVtLmVuZCxcclxuXHRcdFx0XHRyb3dzOiBpdGVtLnJvd3NcclxuXHRcdFx0fTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHRhY3RpdmVTZWxlY3Rpb25JZCA9IG5ld0FjdGl2ZUlkIHx8ICggc2VsZWN0aW9uUmFuZ2VzWzBdID8gc2VsZWN0aW9uUmFuZ2VzWzBdLmlkIDogJycgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHJlbmRlcl9zZWxlY3Rpb25zKCAkcGFnZSApIHtcclxuXHRcdHZhciAkZ3JpZCA9ICRwYWdlLmZpbmQoICcud3BiY190c19ncmlkJyApO1xyXG5cdFx0dmFyIGNvbmZpZyA9IGdldF9ncmlkX2NvbmZpZyggJGdyaWQgKTtcclxuXHJcblx0XHQkcGFnZS5maW5kKCAnLndwYmNfdHNfc2VsZWN0aW9uOm5vdCgud3BiY190c19zZWxlY3Rpb25fdGVtcGxhdGUpJyApLnJlbW92ZSgpO1xyXG5cclxuXHRcdCQuZWFjaCggc2VsZWN0aW9uUmFuZ2VzLCBmdW5jdGlvbiAoIGluZGV4LCBpdGVtICkge1xyXG5cdFx0XHR2YXIgcmFuZ2UgPSBub3JtYWxpemVfc2VsZWN0aW9uX3JhbmdlKCBpdGVtLnN0YXJ0LCBpdGVtLmVuZCwgY29uZmlnICk7XHJcblx0XHRcdHZhciBsZWZ0ID0gcGVyY2VudF9mb3JfbWludXRlKCByYW5nZS5zdGFydCwgY29uZmlnICk7XHJcblx0XHRcdHZhciB3aWR0aCA9IHBlcmNlbnRfZm9yX21pbnV0ZSggcmFuZ2UuZW5kLCBjb25maWcgKSAtIGxlZnQ7XHJcblxyXG5cdFx0XHRpdGVtLnN0YXJ0ID0gcmFuZ2Uuc3RhcnQ7XHJcblx0XHRcdGl0ZW0uZW5kID0gcmFuZ2UuZW5kO1xyXG5cclxuXHRcdFx0JC5lYWNoKCBpdGVtLnJvd3MsIGZ1bmN0aW9uICggcm93SW5kZXgsIHJvd0lkICkge1xyXG5cdFx0XHRcdHZhciAkcm93ID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX3Jvd1tkYXRhLXdwYmMtdHMtcm93PVwiJyArIHJvd0lkICsgJ1wiXScgKTtcclxuXHRcdFx0XHR2YXIgJGxhbmUgPSAkcm93LmZpbmQoICcud3BiY190c19sYW5lJyApO1xyXG5cdFx0XHRcdHZhciAkdGVtcGxhdGUgPSAkbGFuZS5maW5kKCAnLndwYmNfdHNfc2VsZWN0aW9uX3RlbXBsYXRlJyApLmZpcnN0KCk7XHJcblx0XHRcdFx0dmFyICRzZWxlY3Rpb247XHJcblxyXG5cdFx0XHRcdGlmICggISAkbGFuZS5sZW5ndGggfHwgISAkdGVtcGxhdGUubGVuZ3RoICkge1xyXG5cdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0JHNlbGVjdGlvbiA9ICR0ZW1wbGF0ZS5jbG9uZSggZmFsc2UgKTtcclxuXHRcdFx0XHRpZiAoICRzZWxlY3Rpb25bMF0gKSB7XHJcblx0XHRcdFx0XHQkc2VsZWN0aW9uWzBdLmhpZGRlbiA9IGZhbHNlO1xyXG5cdFx0XHRcdFx0JHNlbGVjdGlvblswXS5yZW1vdmVBdHRyaWJ1dGUoICdoaWRkZW4nICk7XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHQkc2VsZWN0aW9uXHJcblx0XHRcdFx0XHQucmVtb3ZlQ2xhc3MoICd3cGJjX3RzX3NlbGVjdGlvbl90ZW1wbGF0ZScgKVxyXG5cdFx0XHRcdFx0LmFkZENsYXNzKCAnaXMtdmlzaWJsZScgKVxyXG5cdFx0XHRcdFx0LnRvZ2dsZUNsYXNzKCAnaXMtYWN0aXZlJywgaXRlbS5pZCA9PT0gYWN0aXZlU2VsZWN0aW9uSWQgKVxyXG5cdFx0XHRcdFx0LmF0dHIoICdkYXRhLXdwYmMtdHMtc2VsZWN0aW9uLWlkJywgaXRlbS5pZCApXHJcblx0XHRcdFx0XHQuY3NzKCB7IGxlZnQ6IGxlZnQgKyAnJScsIHdpZHRoOiB3aWR0aCArICclJyB9ICk7XHJcblxyXG5cdFx0XHRcdCRzZWxlY3Rpb24uZmluZCggJy53cGJjX3RzX3RpbWVfY2hpcF9zdGFydCcgKS50ZXh0KCBtaW51dGVzX3RvX3RpbWUoIHJhbmdlLnN0YXJ0ICkgKTtcclxuXHRcdFx0XHQkc2VsZWN0aW9uLmZpbmQoICcud3BiY190c190aW1lX2NoaXBfZW5kJyApLnRleHQoIG1pbnV0ZXNfdG9fdGltZSggcmFuZ2UuZW5kICkgKTtcclxuXHRcdFx0XHQkbGFuZS5hcHBlbmQoICRzZWxlY3Rpb24gKTtcclxuXHRcdFx0fSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdHVwZGF0ZV9zdW1tYXJ5KCAkcGFnZSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gY2xlYXJfc2VsZWN0aW9uKCAkcGFnZSApIHtcclxuXHRcdHNlbGVjdGlvblJhbmdlcyA9IFtdO1xyXG5cdFx0YWN0aXZlU2VsZWN0aW9uSWQgPSAnJztcclxuXHRcdHJlbmRlcl9zZWxlY3Rpb25zKCAkcGFnZSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gdXBkYXRlX3N1bW1hcnkoICRwYWdlICkge1xyXG5cdFx0dmFyIGNvbmZpZyA9IGdldF9ncmlkX2NvbmZpZyggJHBhZ2UuZmluZCggJy53cGJjX3RzX2dyaWQnICkgKTtcclxuXHRcdHZhciBzbG90Q291bnQgPSAwO1xyXG5cdFx0dmFyIGRhdGVzID0ge307XHJcblx0XHR2YXIgZGF0ZXNDb3VudCA9IDA7XHJcblx0XHR2YXIgZGF0ZVRleHQgPSAnLSc7XHJcblx0XHR2YXIgdGltZVRleHQgPSAnLSc7XHJcblx0XHR2YXIgZGV0YWlscyA9IFtdO1xyXG5cdFx0dmFyIGRldGFpbHNIdG1sID0gJyc7XHJcblxyXG5cdFx0JC5lYWNoKCBzZWxlY3Rpb25SYW5nZXMsIGZ1bmN0aW9uICggaW5kZXgsIGl0ZW0gKSB7XHJcblx0XHRcdHNsb3RDb3VudCArPSBNYXRoLm1heCggMCwgTWF0aC5yb3VuZCggKCBpdGVtLmVuZCAtIGl0ZW0uc3RhcnQgKSAvIGNvbmZpZy5zdGVwICkgKiBpdGVtLnJvd3MubGVuZ3RoICk7XHJcblxyXG5cdFx0XHQkLmVhY2goIGl0ZW0ucm93cywgZnVuY3Rpb24gKCByb3dJbmRleCwgcm93SWQgKSB7XHJcblx0XHRcdFx0dmFyIGxhYmVsID0gcm93X2xhYmVsKCAkcGFnZSwgcm93SWQgKTtcclxuXHJcblx0XHRcdFx0aWYgKCAhIGxhYmVsICkge1xyXG5cdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdH1cclxuXHJcblx0XHRcdFx0ZGF0ZXNbIGxhYmVsIF0gPSB0cnVlO1xyXG5cdFx0XHRcdGRldGFpbHMucHVzaCgge1xyXG5cdFx0XHRcdFx0cm93OiBwYXJzZUludCggcm93SWQsIDEwICksXHJcblx0XHRcdFx0XHRzdGFydDogaXRlbS5zdGFydCxcclxuXHRcdFx0XHRcdGVuZDogaXRlbS5lbmQsXHJcblx0XHRcdFx0XHRsYWJlbDogbGFiZWxcclxuXHRcdFx0XHR9ICk7XHJcblx0XHRcdH0gKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHRkZXRhaWxzLnNvcnQoIGZ1bmN0aW9uICggYSwgYiApIHtcclxuXHRcdFx0aWYgKCBhLnJvdyAhPT0gYi5yb3cgKSB7XHJcblx0XHRcdFx0cmV0dXJuIGEucm93IC0gYi5yb3c7XHJcblx0XHRcdH1cclxuXHRcdFx0aWYgKCBhLnN0YXJ0ICE9PSBiLnN0YXJ0ICkge1xyXG5cdFx0XHRcdHJldHVybiBhLnN0YXJ0IC0gYi5zdGFydDtcclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm4gYS5lbmQgLSBiLmVuZDtcclxuXHRcdH0gKTtcclxuXHJcblx0XHQkLmVhY2goIGRldGFpbHMsIGZ1bmN0aW9uICggaW5kZXgsIGl0ZW0gKSB7XHJcblx0XHRcdHZhciB0aW1lTGFiZWwgPSBtaW51dGVzX3RvX3RpbWUoIGl0ZW0uc3RhcnQgKSArICcgLSAnICsgbWludXRlc190b190aW1lKCBpdGVtLmVuZCApO1xyXG5cclxuXHRcdFx0ZGV0YWlsc0h0bWwgKz0gJzxkaXYgY2xhc3M9XCJ3cGJjX3RzX3NlbGVjdGlvbl9kZXRhaWxfaXRlbVwiPidcclxuXHRcdFx0XHQrICc8c3BhbiBjbGFzcz1cIndwYmNfdHNfc2VsZWN0aW9uX2RldGFpbF9kYXRlXCI+JyArIGVzY2FwZV9odG1sKCBpdGVtLmxhYmVsICkgKyAnPC9zcGFuPidcclxuXHRcdFx0XHQrICc8c3BhbiBjbGFzcz1cIndwYmNfdHNfc2VsZWN0aW9uX2RldGFpbF90aW1lXCI+JyArIGVzY2FwZV9odG1sKCB0aW1lTGFiZWwgKSArICc8L3NwYW4+J1xyXG5cdFx0XHRcdCsgJzwvZGl2Pic7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0ZGF0ZXNDb3VudCA9IE9iamVjdC5rZXlzKCBkYXRlcyApLmxlbmd0aDtcclxuXHJcblx0XHRpZiAoIHNlbGVjdGlvblJhbmdlcy5sZW5ndGggKSB7XHJcblx0XHRcdGRhdGVUZXh0ID0gZGF0ZXNDb3VudCArICggMSA9PT0gZGF0ZXNDb3VudCA/ICcgZGF0ZScgOiAnIGRhdGVzJyApO1xyXG5cdFx0XHR0aW1lVGV4dCA9IHNlbGVjdGlvblJhbmdlcy5sZW5ndGggKyAoIDEgPT09IHNlbGVjdGlvblJhbmdlcy5sZW5ndGggPyAnIGludGVydmFsJyA6ICcgaW50ZXJ2YWxzJyApO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggISBkZXRhaWxzSHRtbCApIHtcclxuXHRcdFx0ZGV0YWlsc0h0bWwgPSAnPGRpdiBjbGFzcz1cIndwYmNfdHNfc2VsZWN0aW9uX2RldGFpbHNfZW1wdHlcIj5ObyB0aW1lIHNsb3RzIHNlbGVjdGVkLjwvZGl2Pic7XHJcblx0XHR9XHJcblxyXG5cdFx0JCggZG9jdW1lbnQgKS5maW5kKCAnW2RhdGEtd3BiYy10cy1kZXRhaWw9XCJzbG90c1wiXScgKS50ZXh0KCBzbG90Q291bnQgKTtcclxuXHRcdCQoIGRvY3VtZW50ICkuZmluZCggJ1tkYXRhLXdwYmMtdHMtZGV0YWlsPVwiZGF0ZXNcIl0nICkudGV4dCggZGF0ZVRleHQgKTtcclxuXHRcdCQoIGRvY3VtZW50ICkuZmluZCggJ1tkYXRhLXdwYmMtdHMtZGV0YWlsPVwidGltZVwiXScgKS50ZXh0KCB0aW1lVGV4dCApO1xyXG5cdFx0JCggZG9jdW1lbnQgKS5maW5kKCAnW2RhdGEtd3BiYy10cy1kZXRhaWw9XCJzZWxlY3Rpb25fbGlzdFwiXScgKS5odG1sKCBkZXRhaWxzSHRtbCApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc2hvd19saXZlX3RpcCggJHBhZ2UsIGV2ZW50ICkge1xyXG5cdFx0dmFyIG9yaWdpbmFsID0gZXZlbnQub3JpZ2luYWxFdmVudCB8fCBldmVudDtcclxuXHRcdHZhciBwb2ludCA9IG9yaWdpbmFsLnRvdWNoZXMgJiYgb3JpZ2luYWwudG91Y2hlcy5sZW5ndGggPyBvcmlnaW5hbC50b3VjaGVzWzBdIDogb3JpZ2luYWw7XHJcblx0XHR2YXIgJHRpcCA9ICRwYWdlLmZpbmQoICcud3BiY190c19saXZlX3RpcCcgKTtcclxuXHRcdHZhciBhY3RpdmUgPSBnZXRfc2VsZWN0aW9uX2J5X2lkKCBhY3RpdmVTZWxlY3Rpb25JZCApO1xyXG5cclxuXHRcdGlmICggISBhY3RpdmUgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoICEgJHRpcC5sZW5ndGggKSB7XHJcblx0XHRcdCR0aXAgPSAkKCAnPGRpdiBjbGFzcz1cIndwYmNfdHNfbGl2ZV90aXBcIj48L2Rpdj4nICkuYXBwZW5kVG8oICRwYWdlICk7XHJcblx0XHR9XHJcblxyXG5cdFx0JHRpcFxyXG5cdFx0XHQudGV4dCggbWludXRlc190b190aW1lKCBhY3RpdmUuc3RhcnQgKSArICcgLSAnICsgbWludXRlc190b190aW1lKCBhY3RpdmUuZW5kICkgKVxyXG5cdFx0XHQuY3NzKCB7XHJcblx0XHRcdFx0bGVmdDogcG9pbnQucGFnZVggKyAxMiArICdweCcsXHJcblx0XHRcdFx0dG9wOiBwb2ludC5wYWdlWSAtIDM4ICsgJ3B4J1xyXG5cdFx0XHR9IClcclxuXHRcdFx0LmFkZENsYXNzKCAnaXMtdmlzaWJsZScgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIGhpZGVfbGl2ZV90aXAoICRwYWdlICkge1xyXG5cdFx0JHBhZ2UuZmluZCggJy53cGJjX3RzX2xpdmVfdGlwJyApLnJlbW92ZUNsYXNzKCAnaXMtdmlzaWJsZScgKTtcclxuXHR9XHJcblxyXG5cdGZ1bmN0aW9uIHN5bmNfc2xvdF9zdGVwX2NvbnRyb2xzKCAkcGFnZSwgc3RlcCApIHtcclxuXHRcdGdldF9jb250cm9sKCAkcGFnZSwgJ3Nsb3Rfc3RlcCcgKS52YWwoIFN0cmluZyggc3RlcCApICk7XHJcblx0XHQkKCAnI3dwYmNfdHNfc2lkZV9zbG90X3N0ZXAnICkudmFsKCBTdHJpbmcoIHN0ZXAgKSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc3luY196b29tX2NvbnRyb2xzKCAkcGFnZSwgc3RlcCApIHtcclxuXHRcdHZhciBpbmRleCA9IHpvb21TdGVwcy5pbmRleE9mKCBzdGVwICk7XHJcblx0XHRpZiAoIC0xID09PSBpbmRleCApIHtcclxuXHRcdFx0aW5kZXggPSAyO1xyXG5cdFx0fVxyXG5cdFx0Z2V0X2NvbnRyb2woICRwYWdlLCAnem9vbScgKS52YWwoIFN0cmluZyggaW5kZXggKSApO1xyXG5cdFx0JCggJyN3cGJjX3RzX3NpZGVfem9vbScgKS52YWwoIFN0cmluZyggaW5kZXggKSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc2V0X3N0ZXAoICRwYWdlLCBzdGVwICkge1xyXG5cdFx0dmFyICRncmlkID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX2dyaWQnICk7XHJcblx0XHQkZ3JpZC5hdHRyKCAnZGF0YS13cGJjLXRzLXN0ZXAnLCBzdGVwICk7XHJcblx0XHRzeW5jX3Nsb3Rfc3RlcF9jb250cm9scyggJHBhZ2UsIHN0ZXAgKTtcclxuXHRcdHN5bmNfem9vbV9jb250cm9scyggJHBhZ2UsIHN0ZXAgKTtcclxuXHRcdHJlbmRlcl9heGlzKCAkZ3JpZCApO1xyXG5cdFx0cG9zaXRpb25fYmFycyggJGdyaWQgKTtcclxuXHRcdHJlbmRlcl9zZWxlY3Rpb25zKCAkcGFnZSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc3luY192aXNpYmxlX3RpbWVfY29udHJvbHMoICRwYWdlLCBzdGFydCwgZW5kICkge1xyXG5cdFx0Z2V0X2NvbnRyb2woICRwYWdlLCAnZGF5X3N0YXJ0JyApLnZhbCggU3RyaW5nKCBzdGFydCApICk7XHJcblx0XHRnZXRfY29udHJvbCggJHBhZ2UsICdkYXlfZW5kJyApLnZhbCggU3RyaW5nKCBlbmQgKSApO1xyXG5cdFx0Z2V0X2NvbnRyb2woICRwYWdlLCAnZGF5X3N0YXJ0X3NsaWRlcicgKS52YWwoIFN0cmluZyggc3RhcnQgKSApO1xyXG5cdFx0Z2V0X2NvbnRyb2woICRwYWdlLCAnZGF5X2VuZF9zbGlkZXInICkudmFsKCBTdHJpbmcoIGVuZCApICk7XHJcblx0XHQkKCAnI3dwYmNfdHNfc2lkZV9zdGFydCcgKS52YWwoIFN0cmluZyggc3RhcnQgKSApO1xyXG5cdFx0JCggJyN3cGJjX3RzX3NpZGVfZW5kJyApLnZhbCggU3RyaW5nKCBlbmQgKSApO1xyXG5cdFx0JCggJyN3cGJjX3RzX3NpZGVfc3RhcnRfc2xpZGVyJyApLnZhbCggU3RyaW5nKCBzdGFydCApICk7XHJcblx0XHQkKCAnI3dwYmNfdHNfc2lkZV9lbmRfc2xpZGVyJyApLnZhbCggU3RyaW5nKCBlbmQgKSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc2V0X3Zpc2libGVfdGltZV9yYW5nZSggJHBhZ2UsIHN0YXJ0LCBlbmQgKSB7XHJcblx0XHR2YXIgJGdyaWQgPSAkcGFnZS5maW5kKCAnLndwYmNfdHNfZ3JpZCcgKTtcclxuXHJcblx0XHRzdGFydCA9IHBhcnNlSW50KCBzdGFydCwgMTAgKTtcclxuXHRcdGVuZCA9IHBhcnNlSW50KCBlbmQsIDEwICk7XHJcblxyXG5cdFx0aWYgKCBlbmQgPD0gc3RhcnQgKSB7XHJcblx0XHRcdGlmICggJCggZG9jdW1lbnQuYWN0aXZlRWxlbWVudCApLmlzKCAnW2RhdGEtd3BiYy10cy1jb250cm9sPVwiZGF5X3N0YXJ0XCJdLCBbZGF0YS13cGJjLXRzLWNvbnRyb2w9XCJkYXlfc3RhcnRfc2xpZGVyXCJdLCAjd3BiY190c19kYXlfc3RhcnQsICN3cGJjX3RzX3NpZGVfc3RhcnQsICN3cGJjX3RzX2RheV9zdGFydF9zbGlkZXIsICN3cGJjX3RzX3NpZGVfc3RhcnRfc2xpZGVyJyApICkge1xyXG5cdFx0XHRcdHN0YXJ0ID0gTWF0aC5tYXgoIDAsIGVuZCAtIDYwICk7XHJcblx0XHRcdH0gZWxzZSB7XHJcblx0XHRcdFx0ZW5kID0gTWF0aC5taW4oIDE0NDAsIHN0YXJ0ICsgNjAgKTtcclxuXHRcdFx0fVxyXG5cdFx0fVxyXG5cclxuXHRcdCRncmlkLmF0dHIoICdkYXRhLXdwYmMtdHMtc3RhcnQnLCBzdGFydCApO1xyXG5cdFx0JGdyaWQuYXR0ciggJ2RhdGEtd3BiYy10cy1lbmQnLCBlbmQgKTtcclxuXHRcdHN5bmNfdmlzaWJsZV90aW1lX2NvbnRyb2xzKCAkcGFnZSwgc3RhcnQsIGVuZCApO1xyXG5cclxuXHRcdHJlbmRlcl9heGlzKCAkZ3JpZCApO1xyXG5cdFx0cG9zaXRpb25fYmFycyggJGdyaWQgKTtcclxuXHRcdHJlbmRlcl9zZWxlY3Rpb25zKCAkcGFnZSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gc2V0X21vZGUoIG1vZGUgKSB7XHJcblx0XHRjdXJyZW50TW9kZSA9IG1vZGU7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBpc19iYXJfc2VsZWN0YWJsZV9mb3JfdGltZV9hY3Rpb24oICRiYXIgKSB7XHJcblx0XHRpZiAoICEgJGJhci5sZW5ndGggKSB7XHJcblx0XHRcdHJldHVybiB0cnVlO1xyXG5cdFx0fVxyXG5cclxuXHRcdHJldHVybiAoXHJcblx0XHRcdCRiYXIuaGFzQ2xhc3MoICd3cGJjX3RzX2Jhcl9ibG9ja2VkJyApXHJcblx0XHRcdCYmICcwJyAhPT0gJGJhci5hdHRyKCAnZGF0YS13cGJjLXRzLWVkaXRhYmxlJyApXHJcblx0XHQpO1xyXG5cdH1cclxuXHJcblx0LyoqXHJcblx0ICogTm90aWZ5IGFjdGl2ZSBhZG1pbmlzdHJhdGlvbiBob3N0cyBhZnRlciBhbiBhdXRob3JpdGF0aXZlIHRpbWUtc2xvdCBzYXZlLlxyXG5cdCAqXHJcblx0ICogVGhlIG5vdGlmaWNhdGlvbiBpcyBkYXRhLW9ubHkgYW5kIGludGVudGlvbmFsbHkgZ3JhbnRzIG5vIG11dGF0aW9uIG9yXHJcblx0ICogYXV0aG9yaXphdGlvbiBhdXRob3JpdHkuIEhvc3RzIHN1Y2ggYXMgVGltZWxpbmUgbWF5IHVzZSBpdCB0byBpbnZhbGlkYXRlXHJcblx0ICogdGhlaXIgb3duIHJlYWQgY2FjaGVzIGFuZCByZXF1ZXN0IGNhbm9uaWNhbCBkYXRhIGFnYWluLlxyXG5cdCAqXHJcblx0ICogQHBhcmFtIHtPYmplY3R9IHJlc3BvbnNlX2RhdGEgU3VjY2Vzc2Z1bCBzZXJ2ZXIgcmVzcG9uc2UgZGF0YS5cclxuXHQgKiBAcmV0dXJuIHt2b2lkfVxyXG5cdCAqL1xyXG5cdGZ1bmN0aW9uIGRpc3BhdGNoX2F2YWlsYWJpbGl0eV90aW1lc2xvdHNfY2hhbmdlZCggcmVzcG9uc2VfZGF0YSApIHtcclxuXHRcdHZhciByZXNvdXJjZV9pZDtcclxuXHRcdHZhciBtb2RlO1xyXG5cdFx0dmFyIGRhdGVzO1xyXG5cdFx0dmFyIGNoYW5nZWRfZXZlbnQ7XHJcblxyXG5cdFx0aWYgKCAhIHJlc3BvbnNlX2RhdGEgfHwgJ2Z1bmN0aW9uJyAhPT0gdHlwZW9mIGRvY3VtZW50LmRpc3BhdGNoRXZlbnQgKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRyZXNvdXJjZV9pZCA9IHBhcnNlSW50KCByZXNwb25zZV9kYXRhLnJlc291cmNlX2lkLCAxMCApIHx8IDA7XHJcblx0XHRtb2RlID0gU3RyaW5nKCByZXNwb25zZV9kYXRhLm1vZGUgfHwgJycgKTtcclxuXHRcdGlmICggMSA+IHJlc291cmNlX2lkIHx8IFsgJ2Jsb2NrJywgJ3VuYmxvY2snIF0uaW5kZXhPZiggbW9kZSApID09PSAtMSApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGRhdGVzID0gQXJyYXkuaXNBcnJheSggcmVzcG9uc2VfZGF0YS5kYXRlcyApID8gcmVzcG9uc2VfZGF0YS5kYXRlcy5maWx0ZXIoIGZ1bmN0aW9uICggZGF0ZV92YWx1ZSApIHtcclxuXHRcdFx0cmV0dXJuIC9eXFxkezR9LVxcZHsyfS1cXGR7Mn0kLy50ZXN0KCBTdHJpbmcoIGRhdGVfdmFsdWUgfHwgJycgKSApO1xyXG5cdFx0fSApLm1hcCggZnVuY3Rpb24gKCBkYXRlX3ZhbHVlICkge1xyXG5cdFx0XHRyZXR1cm4gU3RyaW5nKCBkYXRlX3ZhbHVlICk7XHJcblx0XHR9ICkgOiBbXTtcclxuXHJcblx0XHRpZiAoICdmdW5jdGlvbicgPT09IHR5cGVvZiB3aW5kb3cuQ3VzdG9tRXZlbnQgKSB7XHJcblx0XHRcdGNoYW5nZWRfZXZlbnQgPSBuZXcgd2luZG93LkN1c3RvbUV2ZW50KCAnd3BiYzphdmFpbGFiaWxpdHktdGltZXNsb3RzOmNoYW5nZWQnLCB7XHJcblx0XHRcdFx0ZGV0YWlsOiB7XHJcblx0XHRcdFx0XHRzY2hlbWFfdmVyc2lvbjogMSxcclxuXHRcdFx0XHRcdHJlc291cmNlX2lkOiByZXNvdXJjZV9pZCxcclxuXHRcdFx0XHRcdG1vZGU6IG1vZGUsXHJcblx0XHRcdFx0XHRkYXRlczogZGF0ZXNcclxuXHRcdFx0XHR9XHJcblx0XHRcdH0gKTtcclxuXHRcdH0gZWxzZSBpZiAoIGRvY3VtZW50LmNyZWF0ZUV2ZW50ICkge1xyXG5cdFx0XHRjaGFuZ2VkX2V2ZW50ID0gZG9jdW1lbnQuY3JlYXRlRXZlbnQoICdDdXN0b21FdmVudCcgKTtcclxuXHRcdFx0Y2hhbmdlZF9ldmVudC5pbml0Q3VzdG9tRXZlbnQoICd3cGJjOmF2YWlsYWJpbGl0eS10aW1lc2xvdHM6Y2hhbmdlZCcsIGZhbHNlLCBmYWxzZSwge1xyXG5cdFx0XHRcdHNjaGVtYV92ZXJzaW9uOiAxLFxyXG5cdFx0XHRcdHJlc291cmNlX2lkOiByZXNvdXJjZV9pZCxcclxuXHRcdFx0XHRtb2RlOiBtb2RlLFxyXG5cdFx0XHRcdGRhdGVzOiBkYXRlc1xyXG5cdFx0XHR9ICk7XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCBjaGFuZ2VkX2V2ZW50ICkge1xyXG5cdFx0XHRkb2N1bWVudC5kaXNwYXRjaEV2ZW50KCBjaGFuZ2VkX2V2ZW50ICk7XHJcblx0XHR9XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBydW5fY29tbWFuZCggJHBhZ2UsIG1vZGUgKSB7XHJcblx0XHR2YXIgc2V0dGluZ3MgPSB3aW5kb3cud3BiY19hdmFpbGFiaWxpdHlfdGltZXNsb3RzX3BhZ2UgfHwge307XHJcblx0XHR2YXIgbGFiZWxzID0gc2V0dGluZ3MuaTE4biB8fCB7fTtcclxuXHRcdHZhciBwYXlsb2FkO1xyXG5cclxuXHRcdGlmICggYWN0aXZlU2F2ZVJlcXVlc3QgJiYgYWN0aXZlU2F2ZVJlcXVlc3QucmVhZHlTdGF0ZSAhPT0gNCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdHNldF9tb2RlKCBtb2RlICk7XHJcblx0XHRpZiAoICEgc2VsZWN0aW9uUmFuZ2VzLmxlbmd0aCApIHtcclxuXHRcdFx0aWYgKCB3aW5kb3cud3BiY19hZG1pbl9zaG93X21lc3NhZ2UgKSB7XHJcblx0XHRcdFx0d3BiY19hZG1pbl9zaG93X21lc3NhZ2UoIGxhYmVscy5zZWxlY3Rfc2xvdHNfZmlyc3QgfHwgJ1NlbGVjdCBvbmUgb3IgbW9yZSB0aW1lIHJhbmdlcyBmaXJzdC4nLCAnd2FybmluZycsIDM1MDAgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblxyXG5cdFx0cGF5bG9hZCA9IGdldF9zZWxlY3Rpb25fcGF5bG9hZCggJHBhZ2UgKTtcclxuXHRcdGlmICggISBzZXR0aW5ncy5hamF4X3VybCB8fCAhIHNldHRpbmdzLm5vbmNlIHx8ICEgcGF5bG9hZC5sZW5ndGggKSB7XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIHdpbmRvdy53cGJjX2FkbWluX3Nob3dfbWVzc2FnZV9wcm9jZXNzaW5nICkge1xyXG5cdFx0XHR3cGJjX2FkbWluX3Nob3dfbWVzc2FnZV9wcm9jZXNzaW5nKCAnJyApO1xyXG5cdFx0fVxyXG5cdFx0c2V0X3RpbWVsaW5lX2xvYWRpbmcoICRwYWdlLCB0cnVlLCBsYWJlbHMuc2F2aW5nIHx8ICdTYXZpbmcnICk7XHJcblx0XHRzZXRfYWN0aW9uX2J1dHRvbnNfYnVzeSggJHBhZ2UsIHRydWUgKTtcclxuXHJcblx0XHRhY3RpdmVTYXZlUmVxdWVzdCA9ICQucG9zdCggc2V0dGluZ3MuYWpheF91cmwsIHtcclxuXHRcdFx0YWN0aW9uOiAnV1BCQ19BSlhfQVZBSUxBQklMSVRZX1RJTUVTTE9UU19TQVZFJyxcclxuXHRcdFx0bm9uY2U6IHNldHRpbmdzLm5vbmNlLFxyXG5cdFx0XHRyZXNvdXJjZV9pZDogZ2V0X2NvbnRyb2woICRwYWdlLCAncmVzb3VyY2UnICkudmFsKCksXHJcblx0XHRcdG1vZGU6IG1vZGUsXHJcblx0XHRcdGludGVydmFsczogSlNPTi5zdHJpbmdpZnkoIHBheWxvYWQgKVxyXG5cdFx0fSApLmRvbmUoIGZ1bmN0aW9uICggcmVzcG9uc2UgKSB7XHJcblx0XHRcdGlmICggcmVzcG9uc2UgJiYgcmVzcG9uc2Uuc3VjY2VzcyApIHtcclxuXHRcdFx0XHRkaXNwYXRjaF9hdmFpbGFiaWxpdHlfdGltZXNsb3RzX2NoYW5nZWQoIHJlc3BvbnNlLmRhdGEgfHwge30gKTtcclxuXHRcdFx0XHRpZiAoIHdpbmRvdy53cGJjX2FkbWluX3Nob3dfbWVzc2FnZSApIHtcclxuXHRcdFx0XHRcdHdwYmNfYWRtaW5fc2hvd19tZXNzYWdlKCAnYmxvY2snID09PSBtb2RlID8gKCBsYWJlbHMuYmxvY2tfc3VjY2VzcyB8fCAnU2VsZWN0ZWQgdGltZSByYW5nZXMgaGF2ZSBiZWVuIGJsb2NrZWQuJyApIDogKCBsYWJlbHMudW5ibG9ja19zdWNjZXNzIHx8ICdTZWxlY3RlZCB0aW1lIHJhbmdlcyBoYXZlIGJlZW4gdW5ibG9ja2VkLicgKSwgJ3N1Y2Nlc3MnLCA1MDAwICk7XHJcblx0XHRcdFx0fVxyXG5cdFx0XHRcdGNsZWFyX3NlbGVjdGlvbiggJHBhZ2UgKTtcclxuXHRcdFx0XHRsb2FkX2Jsb2NrZWRfaW50ZXJ2YWxzKCAkcGFnZSApO1xyXG5cdFx0XHR9IGVsc2UgaWYgKCB3aW5kb3cud3BiY19hZG1pbl9zaG93X21lc3NhZ2UgKSB7XHJcblx0XHRcdFx0d3BiY19hZG1pbl9zaG93X21lc3NhZ2UoIGxhYmVscy5zYXZlX2Vycm9yIHx8ICdVbmFibGUgdG8gc2F2ZSB0aW1lLXNsb3QgYXZhaWxhYmlsaXR5LicsICdlcnJvcicsIDUwMDAgKTtcclxuXHRcdFx0fVxyXG5cdFx0fSApLmZhaWwoIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0aWYgKCB3aW5kb3cud3BiY19hZG1pbl9zaG93X21lc3NhZ2UgKSB7XHJcblx0XHRcdFx0d3BiY19hZG1pbl9zaG93X21lc3NhZ2UoIGxhYmVscy5zYXZlX2Vycm9yIHx8ICdVbmFibGUgdG8gc2F2ZSB0aW1lLXNsb3QgYXZhaWxhYmlsaXR5LicsICdlcnJvcicsIDUwMDAgKTtcclxuXHRcdFx0fVxyXG5cdFx0fSApLmFsd2F5cyggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRhY3RpdmVTYXZlUmVxdWVzdCA9IG51bGw7XHJcblx0XHRcdHNldF9hY3Rpb25fYnV0dG9uc19idXN5KCAkcGFnZSwgZmFsc2UgKTtcclxuXHJcblx0XHRcdGlmICggISBhY3RpdmVMb2FkUmVxdWVzdCB8fCBhY3RpdmVMb2FkUmVxdWVzdC5yZWFkeVN0YXRlID09PSA0ICkge1xyXG5cdFx0XHRcdHNldF90aW1lbGluZV9sb2FkaW5nKCAkcGFnZSwgZmFsc2UsIGxhYmVscy5sb2FkaW5nIHx8ICdMb2FkaW5nJyApO1xyXG5cdFx0XHR9XHJcblx0XHR9ICk7XHJcblx0fVxyXG5cclxuXHRmdW5jdGlvbiBpbml0X2RhdGVfcmFuZ2VfcGlja2VyKCAkcGFnZSApIHtcclxuXHRcdHZhciAkZGF0ZSA9IGdldF9jb250cm9sKCAkcGFnZSwgJ2RhdGVfcmFuZ2UnICk7XHJcblx0XHR2YXIgJGRhdGVXcmFwID0gJGRhdGUuY2xvc2VzdCggJy53cGJjX3RzX2lucHV0X2ljb24nICk7XHJcblx0XHR2YXIgZmlyc3REYXkgPSAwO1xyXG5cclxuXHRcdGlmICggISAkLmZuLmRhdGVwaWNrICkge1xyXG5cdFx0XHRpZiAoIHdpbmRvdy5jb25zb2xlICkge1xyXG5cdFx0XHRcdGNvbnNvbGUubG9nKCAnV1BCQyBFcnJvci4gSmF2YVNjcmlwdCBsaWJyYXJ5IFwiZGF0ZXBpY2tcIiB3YXMgbm90IGRlZmluZWQuJyApO1xyXG5cdFx0XHR9XHJcblx0XHRcdHJldHVybjtcclxuXHRcdH1cclxuXHJcblx0XHRpZiAoIHdpbmRvdy5fd3BiYyAmJiAnZnVuY3Rpb24nID09PSB0eXBlb2Ygd2luZG93Ll93cGJjLmdldF9vdGhlcl9wYXJhbSApIHtcclxuXHRcdFx0Zmlyc3REYXkgPSBwYXJzZUludCggd2luZG93Ll93cGJjLmdldF9vdGhlcl9wYXJhbSggJ2NhbGVuZGFyc19fZmlyc3RfZGF5JyApLCAxMCApIHx8IDA7XHJcblx0XHR9XHJcblxyXG5cdFx0aWYgKCAkZGF0ZS5oYXNDbGFzcyggJC5kYXRlcGljay5tYXJrZXJDbGFzc05hbWUgKSApIHtcclxuXHRcdFx0dHJ5IHtcclxuXHRcdFx0XHQkZGF0ZS5kYXRlcGljayggJ2Rlc3Ryb3knICk7XHJcblx0XHRcdH0gY2F0Y2ggKCBlcnJvciApIHt9XHJcblx0XHR9XHJcblxyXG5cdFx0JGRhdGUuZGF0ZXBpY2soIHtcclxuXHRcdFx0YmVmb3JlU2hvd0RheTogZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdHJldHVybiBbIHRydWUsICdkYXRlX2F2YWlsYWJsZScgXTtcclxuXHRcdFx0fSxcclxuXHRcdFx0b25TZWxlY3Q6IGZ1bmN0aW9uICggc3RyaW5nRGF0ZXMsIGpzRGF0ZXNBcnIgKSB7XHJcblx0XHRcdFx0YXBwbHlfZGF0ZV9yYW5nZV9zZWxlY3Rpb24oICRwYWdlLCBwYXJzZV9kYXRlcGlja19zZWxlY3Rpb24oIHN0cmluZ0RhdGVzLCBqc0RhdGVzQXJyICkgKTtcclxuXHRcdFx0fSxcclxuXHRcdFx0b25DbG9zZTogZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdHdpbmRvdy5zZXRUaW1lb3V0KCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdFx0XHRzeW5jX2RhdGVfcmFuZ2VfZnJvbV9pbnB1dCggJHBhZ2UgKTtcclxuXHRcdFx0XHR9LCAwICk7XHJcblx0XHRcdH0sXHJcblx0XHRcdHNob3dPbjogJ25vbmUnLFxyXG5cdFx0XHRzaG93QW5pbTogJ3Nob3cnLFxyXG5cdFx0XHRkdXJhdGlvbjogJycsXHJcblx0XHRcdHJhbmdlU2VsZWN0OiB0cnVlLFxyXG5cdFx0XHRtdWx0aVNlbGVjdDogMCxcclxuXHRcdFx0bnVtYmVyT2ZNb250aHM6IDEsXHJcblx0XHRcdHN0ZXBNb250aHM6IDEsXHJcblx0XHRcdHByZXZUZXh0OiAnJmxzYXF1bzsnLFxyXG5cdFx0XHRuZXh0VGV4dDogJyZyc2FxdW87JyxcclxuXHRcdFx0ZGF0ZUZvcm1hdDogJ00gZCwgeXknLFxyXG5cdFx0XHRjaGFuZ2VNb250aDogZmFsc2UsXHJcblx0XHRcdGNoYW5nZVllYXI6IGZhbHNlLFxyXG5cdFx0XHRtaW5EYXRlOiBudWxsLFxyXG5cdFx0XHRtYXhEYXRlOiBudWxsLFxyXG5cdFx0XHRzaG93U3RhdHVzOiBmYWxzZSxcclxuXHRcdFx0bXVsdGlTZXBhcmF0b3I6ICcsICcsXHJcblx0XHRcdGNsb3NlQXRUb3A6IG51bGwsXHJcblx0XHRcdGZpcnN0RGF5OiBmaXJzdERheSxcclxuXHRcdFx0Z290b0N1cnJlbnQ6IGZhbHNlLFxyXG5cdFx0XHRoaWRlSWZOb1ByZXZOZXh0OiB0cnVlLFxyXG5cdFx0XHR1c2VUaGVtZVJvbGxlcjogZmFsc2UsXHJcblx0XHRcdG1hbmRhdG9yeTogdHJ1ZVxyXG5cdFx0fSApO1xyXG5cclxuXHRcdGZ1bmN0aW9uIHNob3dfZGF0ZV9yYW5nZV9waWNrZXIoKSB7XHJcblx0XHRcdHZhciBpbnB1dCA9ICRkYXRlLmdldCggMCApO1xyXG5cclxuXHRcdFx0aWYgKCAhIGlucHV0IHx8ICEgJC5kYXRlcGljayB8fCAhICQuZGF0ZXBpY2suX3Nob3dEYXRlcGljayB8fCAhICRkYXRlLmhhc0NsYXNzKCAkLmRhdGVwaWNrLm1hcmtlckNsYXNzTmFtZSApICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0aWYgKCAoICQuZGF0ZXBpY2suX2xhc3RJbnB1dCA9PT0gaW5wdXQgKSAmJiAhICQuZGF0ZXBpY2suX2RhdGVwaWNrZXJTaG93aW5nICkge1xyXG5cdFx0XHRcdCQuZGF0ZXBpY2suX2xhc3RJbnB1dCA9IG51bGw7XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGlmICggKCAkLmRhdGVwaWNrLl9sYXN0SW5wdXQgPT09IGlucHV0ICkgJiYgJC5kYXRlcGljay5fZGF0ZXBpY2tlclNob3dpbmcgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHQkLmRhdGVwaWNrLl9zaG93RGF0ZXBpY2soIGlucHV0ICk7XHJcblx0XHRcdCQoICcjZGF0ZXBpY2stZGl2LCAuZGF0ZXBpY2stcG9wdXAnICkuY3NzKCAnei1pbmRleCcsIDEwMDAwMTAgKTtcclxuXHRcdH1cclxuXHJcblx0XHQkZGF0ZS5vZmYoICdjbGljay53cGJjX3RzX2RhdGVfcmFuZ2Vfb3BlbiBmb2N1cy53cGJjX3RzX2RhdGVfcmFuZ2Vfb3BlbiBrZXlkb3duLndwYmNfdHNfZGF0ZV9yYW5nZV9vcGVuJyApLm9uKCAnY2xpY2sud3BiY190c19kYXRlX3JhbmdlX29wZW4gZm9jdXMud3BiY190c19kYXRlX3JhbmdlX29wZW4ga2V5ZG93bi53cGJjX3RzX2RhdGVfcmFuZ2Vfb3BlbicsIGZ1bmN0aW9uICggZXZlbnQgKSB7XHJcblx0XHRcdGlmICggJ2tleWRvd24nID09PSBldmVudC50eXBlICkge1xyXG5cdFx0XHRcdGlmICggKCAnRW50ZXInICE9PSBldmVudC5rZXkgKSAmJiAoICcgJyAhPT0gZXZlbnQua2V5ICkgJiYgKCAxMyAhPT0gZXZlbnQud2hpY2ggKSAmJiAoIDMyICE9PSBldmVudC53aGljaCApICkge1xyXG5cdFx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHRcdH1cclxuXHRcdFx0XHRldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRzaG93X2RhdGVfcmFuZ2VfcGlja2VyKCk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JGRhdGVXcmFwLm9mZiggJ21vdXNlZG93bi53cGJjX3RzX2RhdGVfcmFuZ2Vfb3BlbiBjbGljay53cGJjX3RzX2RhdGVfcmFuZ2Vfb3BlbicgKVxyXG5cdFx0XHQub24oICdtb3VzZWRvd24ud3BiY190c19kYXRlX3JhbmdlX29wZW4nLCBmdW5jdGlvbiAoIGV2ZW50ICkge1xyXG5cdFx0XHRcdGV2ZW50LnN0b3BQcm9wYWdhdGlvbigpO1xyXG5cdFx0XHR9IClcclxuXHRcdFx0Lm9uKCAnY2xpY2sud3BiY190c19kYXRlX3JhbmdlX29wZW4nLCBmdW5jdGlvbiAoIGV2ZW50ICkge1xyXG5cdFx0XHRcdGlmICggZXZlbnQudGFyZ2V0ICE9PSAkZGF0ZS5nZXQoIDAgKSApIHtcclxuXHRcdFx0XHRcdGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRcdFx0fVxyXG5cclxuXHRcdFx0XHQkZGF0ZS50cmlnZ2VyKCAnZm9jdXMnICk7XHJcblx0XHRcdFx0c2hvd19kYXRlX3JhbmdlX3BpY2tlcigpO1xyXG5cdFx0XHR9ICk7XHJcblxyXG5cdFx0JGRhdGUub24oICdjaGFuZ2UgaW5wdXQnLCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHN5bmNfZGF0ZV9yYW5nZV9mcm9tX2lucHV0KCAkcGFnZSApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gaW5pdF9yaWdodGJhcl90YWJzKCkge1xyXG5cdFx0JCggZG9jdW1lbnQgKS5vbiggJ2NsaWNrJywgJy53cGJjX3RzX3JpZ2h0YmFyX3RhYnMgW3JvbGU9XCJ0YWJcIl0nLCBmdW5jdGlvbiAoIGV2ZW50ICkge1xyXG5cdFx0XHR2YXIgJHRhYiA9ICQoIHRoaXMgKTtcclxuXHRcdFx0dmFyIHBhbmVsSWQgPSAkdGFiLmF0dHIoICdhcmlhLWNvbnRyb2xzJyApO1xyXG5cdFx0XHR2YXIgJHBhbmVsID0gJCggJyMnICsgcGFuZWxJZCApO1xyXG5cdFx0XHR2YXIgJHRhYmxpc3QgPSAkdGFiLmNsb3Nlc3QoICdbcm9sZT1cInRhYmxpc3RcIl0nICk7XHJcblxyXG5cdFx0XHRpZiAoICEgJHBhbmVsLmxlbmd0aCApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRcdCR0YWJsaXN0LmZpbmQoICdbcm9sZT1cInRhYlwiXScgKS5hdHRyKCAnYXJpYS1zZWxlY3RlZCcsICdmYWxzZScgKTtcclxuXHRcdFx0JHRhYi5hdHRyKCAnYXJpYS1zZWxlY3RlZCcsICd0cnVlJyApO1xyXG5cdFx0XHQkKCAnLndwYmNfdHNfcmlnaHRiYXJfcGFuZWxzIC53cGJjX2JmYl9fcGFsZXR0ZV9wYW5lbCcgKS5hdHRyKCAnaGlkZGVuJywgJ2hpZGRlbicgKS5hdHRyKCAnYXJpYS1oaWRkZW4nLCAndHJ1ZScgKTtcclxuXHRcdFx0JHBhbmVsLmVhY2goIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0XHR0aGlzLmhpZGRlbiA9IGZhbHNlO1xyXG5cdFx0XHRcdHRoaXMucmVtb3ZlQXR0cmlidXRlKCAnaGlkZGVuJyApO1xyXG5cdFx0XHR9ICkuYXR0ciggJ2FyaWEtaGlkZGVuJywgJ2ZhbHNlJyApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gaW5pdF90aW1lX3Nsb3RzX3BhZ2UoIGNvbnRleHQsIGZvcmNlICkge1xyXG5cdFx0dmFyICRjb250ZXh0ID0gY29udGV4dCA/ICQoIGNvbnRleHQgKSA6ICQoIGRvY3VtZW50ICk7XHJcblx0XHR2YXIgJHBhZ2VzID0gJGNvbnRleHQuaXMoICcud3BiY190c19wYWdlJyApID8gJGNvbnRleHQgOiAkY29udGV4dC5maW5kKCAnLndwYmNfdHNfcGFnZScgKTtcclxuXHJcblx0XHRpZiAoICEgJHBhZ2VzLmxlbmd0aCApIHtcclxuXHRcdFx0cmV0dXJuO1xyXG5cdFx0fVxyXG5cclxuXHRcdGlmICggISBmb3JjZSApIHtcclxuXHRcdFx0JHBhZ2VzID0gJHBhZ2VzLmZpbHRlciggZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRcdHJldHVybiAnMCcgIT09ICQoIHRoaXMgKS5hdHRyKCAnZGF0YS13cGJjLXRzLWF1dG8taW5pdCcgKTtcclxuXHRcdFx0fSApO1xyXG5cdFx0fVxyXG5cclxuXHRcdCRwYWdlcy5lYWNoKCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdGluaXRfdGltZV9zbG90c19jb21wb25lbnQoICQoIHRoaXMgKSApO1xyXG5cdFx0fSApO1xyXG5cdH1cclxuXHJcblx0ZnVuY3Rpb24gaW5pdF90aW1lX3Nsb3RzX2NvbXBvbmVudCggJHBhZ2UgKSB7XHJcblx0XHR2YXIgJGdyaWQ7XHJcblx0XHR2YXIgaXNEcmFnZ2luZyA9IGZhbHNlO1xyXG5cdFx0dmFyIGRyYWdTdGFydE1pbnV0ZSA9IDA7XHJcblx0XHR2YXIgZHJhZ1N0YXJ0Um93ID0gbnVsbDtcclxuXHRcdHZhciBkcmFnU2VsZWN0aW9uSWQgPSAnJztcclxuXHRcdHZhciByZXNpemVNb2RlID0gJyc7XHJcblxyXG5cdFx0aWYgKCAkcGFnZS5hdHRyKCAnZGF0YS13cGJjLXRzLWluaXRpYWxpemVkJyApICkge1xyXG5cdFx0XHRyZXR1cm47XHJcblx0XHR9XHJcblx0XHQkcGFnZS5hdHRyKCAnZGF0YS13cGJjLXRzLWluaXRpYWxpemVkJywgJzEnICk7XHJcblxyXG5cdFx0Y2FjaGVfcm93X3RlbXBsYXRlcyggJHBhZ2UgKTtcclxuXHRcdCRncmlkID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX2dyaWQnICk7XHJcblx0XHRyZW5kZXJfYXhpcyggJGdyaWQgKTtcclxuXHRcdHBvc2l0aW9uX2JhcnMoICRncmlkICk7XHJcblx0XHRpbml0X2RhdGVfcmFuZ2VfcGlja2VyKCAkcGFnZSApO1xyXG5cdFx0bG9hZF9ibG9ja2VkX2ludGVydmFscyggJHBhZ2UgKTtcclxuXHRcdHNldF9tb2RlKCBjdXJyZW50TW9kZSApO1xyXG5cdFx0c3luY19zbG90X3N0ZXBfY29udHJvbHMoICRwYWdlLCBnZXRfZ3JpZF9jb25maWcoICRncmlkICkuc3RlcCApO1xyXG5cdFx0c3luY196b29tX2NvbnRyb2xzKCAkcGFnZSwgZ2V0X2dyaWRfY29uZmlnKCAkZ3JpZCApLnN0ZXAgKTtcclxuXHRcdHN5bmNfdmlzaWJsZV90aW1lX2NvbnRyb2xzKCAkcGFnZSwgZ2V0X2dyaWRfY29uZmlnKCAkZ3JpZCApLnN0YXJ0LCBnZXRfZ3JpZF9jb25maWcoICRncmlkICkuZW5kICk7XHJcblx0XHRiaW5kX2Zsb2F0aW5nX2hlYWRlciggJHBhZ2UgKTtcclxuXHJcblx0XHQkcGFnZS5vbiggJ2NoYW5nZScsICdbZGF0YS13cGJjLXRzLWNvbnRyb2w9XCJzbG90X3N0ZXBcIl0sICN3cGJjX3RzX3Nsb3Rfc3RlcCcsIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0c2V0X3N0ZXAoICRwYWdlLCBwYXJzZUludCggJCggdGhpcyApLnZhbCgpLCAxMCApICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JCggZG9jdW1lbnQgKS5vbiggJ2NoYW5nZScsICcjd3BiY190c19zaWRlX3Nsb3Rfc3RlcCcsIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0c2V0X3N0ZXAoICRwYWdlLCBwYXJzZUludCggJCggdGhpcyApLnZhbCgpLCAxMCApICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JHBhZ2Uub24oICdjaGFuZ2UnLCAnW2RhdGEtd3BiYy10cy1jb250cm9sPVwicmVzb3VyY2VcIl0sICN3cGJjX3RzX3Jlc291cmNlJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRsb2FkX2Jsb2NrZWRfaW50ZXJ2YWxzKCAkcGFnZSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCRwYWdlLm9uKCAnaW5wdXQgY2hhbmdlJywgJ1tkYXRhLXdwYmMtdHMtY29udHJvbD1cInpvb21cIl0sICN3cGJjX3RzX3pvb20nLCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHZhciBpbmRleCA9IHBhcnNlSW50KCAkKCB0aGlzICkudmFsKCksIDEwICk7XHJcblx0XHRcdHNldF9zdGVwKCAkcGFnZSwgem9vbVN0ZXBzWyBpbmRleCBdIHx8IDE1ICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JCggZG9jdW1lbnQgKS5vbiggJ2lucHV0IGNoYW5nZScsICcjd3BiY190c19zaWRlX3pvb20nLCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHZhciBpbmRleCA9IHBhcnNlSW50KCAkKCB0aGlzICkudmFsKCksIDEwICk7XHJcblx0XHRcdHNldF9zdGVwKCAkcGFnZSwgem9vbVN0ZXBzWyBpbmRleCBdIHx8IDE1ICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JHBhZ2Uub24oICdjbGljaycsICdbZGF0YS13cGJjLXRzLXpvb21dJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0XHR2YXIgJHpvb20gPSBnZXRfY29udHJvbCggJHBhZ2UsICd6b29tJyApO1xyXG5cdFx0XHR2YXIgdmFsdWUgPSBwYXJzZUludCggJHpvb20udmFsKCksIDEwICk7XHJcblx0XHRcdHZhbHVlICs9ICdpbicgPT09ICQoIHRoaXMgKS5hdHRyKCAnZGF0YS13cGJjLXRzLXpvb20nICkgPyAxIDogLTE7XHJcblx0XHRcdHZhbHVlID0gY2xhbXAoIHZhbHVlLCAwLCB6b29tU3RlcHMubGVuZ3RoIC0gMSApO1xyXG5cdFx0XHQkem9vbS52YWwoIFN0cmluZyggdmFsdWUgKSApLnRyaWdnZXIoICdjaGFuZ2UnICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JCggZG9jdW1lbnQgKS5vbiggJ2NsaWNrJywgJy53cGJjX3RzX3JpZ2h0YmFyX3BhbmVscyBbZGF0YS13cGJjLXRzLXpvb21dJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0XHR2YXIgJHpvb20gPSAkKCAnI3dwYmNfdHNfc2lkZV96b29tJyApO1xyXG5cdFx0XHR2YXIgdmFsdWUgPSBwYXJzZUludCggJHpvb20udmFsKCksIDEwICk7XHJcblx0XHRcdHZhbHVlICs9ICdpbicgPT09ICQoIHRoaXMgKS5hdHRyKCAnZGF0YS13cGJjLXRzLXpvb20nICkgPyAxIDogLTE7XHJcblx0XHRcdHZhbHVlID0gY2xhbXAoIHZhbHVlLCAwLCB6b29tU3RlcHMubGVuZ3RoIC0gMSApO1xyXG5cdFx0XHQkem9vbS52YWwoIFN0cmluZyggdmFsdWUgKSApLnRyaWdnZXIoICdjaGFuZ2UnICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JHBhZ2Uub24oICdjaGFuZ2UnLCAnW2RhdGEtd3BiYy10cy1jb250cm9sPVwiZGF5X3N0YXJ0XCJdLCBbZGF0YS13cGJjLXRzLWNvbnRyb2w9XCJkYXlfZW5kXCJdLCAjd3BiY190c19kYXlfc3RhcnQsICN3cGJjX3RzX2RheV9lbmQnLCBmdW5jdGlvbiAoKSB7XHJcblx0XHRcdHNldF92aXNpYmxlX3RpbWVfcmFuZ2UoICRwYWdlLCBnZXRfY29udHJvbCggJHBhZ2UsICdkYXlfc3RhcnQnICkudmFsKCksIGdldF9jb250cm9sKCAkcGFnZSwgJ2RheV9lbmQnICkudmFsKCkgKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHQkKCBkb2N1bWVudCApLm9uKCAnY2hhbmdlJywgJyN3cGJjX3RzX3NpZGVfc3RhcnQsICN3cGJjX3RzX3NpZGVfZW5kJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRzZXRfdmlzaWJsZV90aW1lX3JhbmdlKCAkcGFnZSwgJCggJyN3cGJjX3RzX3NpZGVfc3RhcnQnICkudmFsKCksICQoICcjd3BiY190c19zaWRlX2VuZCcgKS52YWwoKSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCRwYWdlLm9uKCAnaW5wdXQgY2hhbmdlJywgJ1tkYXRhLXdwYmMtdHMtY29udHJvbD1cImRheV9zdGFydF9zbGlkZXJcIl0sIFtkYXRhLXdwYmMtdHMtY29udHJvbD1cImRheV9lbmRfc2xpZGVyXCJdLCAjd3BiY190c19kYXlfc3RhcnRfc2xpZGVyLCAjd3BiY190c19kYXlfZW5kX3NsaWRlcicsIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0c2V0X3Zpc2libGVfdGltZV9yYW5nZSggJHBhZ2UsIGdldF9jb250cm9sKCAkcGFnZSwgJ2RheV9zdGFydF9zbGlkZXInICkudmFsKCksIGdldF9jb250cm9sKCAkcGFnZSwgJ2RheV9lbmRfc2xpZGVyJyApLnZhbCgpICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JCggZG9jdW1lbnQgKS5vbiggJ2lucHV0IGNoYW5nZScsICcjd3BiY190c19zaWRlX3N0YXJ0X3NsaWRlciwgI3dwYmNfdHNfc2lkZV9lbmRfc2xpZGVyJywgZnVuY3Rpb24gKCkge1xyXG5cdFx0XHRzZXRfdmlzaWJsZV90aW1lX3JhbmdlKCAkcGFnZSwgJCggJyN3cGJjX3RzX3NpZGVfc3RhcnRfc2xpZGVyJyApLnZhbCgpLCAkKCAnI3dwYmNfdHNfc2lkZV9lbmRfc2xpZGVyJyApLnZhbCgpICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JHBhZ2Uub24oICdjbGljaycsICdbZGF0YS13cGJjLXRzLWNvbW1hbmRdJywgZnVuY3Rpb24gKCBldmVudCApIHtcclxuXHRcdFx0ZXZlbnQucHJldmVudERlZmF1bHQoKTtcclxuXHRcdFx0cnVuX2NvbW1hbmQoICRwYWdlLCAkKCB0aGlzICkuYXR0ciggJ2RhdGEtd3BiYy10cy1jb21tYW5kJyApICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JHBhZ2Uub24oICdjbGljaycsICdbZGF0YS13cGJjLXRzLXJhbmdlLXNoaWZ0XScsIGZ1bmN0aW9uICggZXZlbnQgKSB7XHJcblx0XHRcdGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRcdHNoaWZ0X2RhdGVfcmFuZ2UoICRwYWdlLCAkKCB0aGlzICkuYXR0ciggJ2RhdGEtd3BiYy10cy1yYW5nZS1zaGlmdCcgKSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCRwYWdlLm9uKCAnY2xpY2snLCAnW2RhdGEtd3BiYy10cy1jcmVhdGUtYm9va2luZ10nLCBmdW5jdGlvbiAoIGV2ZW50ICkge1xyXG5cdFx0XHRldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xyXG5cdFx0XHRjcmVhdGVfYm9va2luZ19mcm9tX2FjdGl2ZV9zZWxlY3Rpb24oICRwYWdlICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JHBhZ2UuY2xvc2VzdCggJy5tb2RhbCcgKS5vZmYoICdjbGljay53cGJjX3RzX2NyZWF0ZV9ib29raW5nJyApLm9uKCAnY2xpY2sud3BiY190c19jcmVhdGVfYm9va2luZycsICdbZGF0YS13cGJjLXRzLWNyZWF0ZS1ib29raW5nXScsIGZ1bmN0aW9uICggZXZlbnQgKSB7XHJcblx0XHRcdGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRcdGNyZWF0ZV9ib29raW5nX2Zyb21fYWN0aXZlX3NlbGVjdGlvbiggJHBhZ2UgKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHQkcGFnZS5jbG9zZXN0KCAnLm1vZGFsJyApLm9mZiggJ2NsaWNrLndwYmNfdHNfZm9vdGVyX2NvbW1hbmQnICkub24oICdjbGljay53cGJjX3RzX2Zvb3Rlcl9jb21tYW5kJywgJ1tkYXRhLXdwYmMtdHMtY29tbWFuZF0nLCBmdW5jdGlvbiAoIGV2ZW50ICkge1xyXG5cdFx0XHRldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xyXG5cdFx0XHRydW5fY29tbWFuZCggJHBhZ2UsICQoIHRoaXMgKS5hdHRyKCAnZGF0YS13cGJjLXRzLWNvbW1hbmQnICkgKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHQkcGFnZS5jbG9zZXN0KCAnLm1vZGFsJyApLm9mZiggJ2NsaWNrLndwYmNfdHNfZm9vdGVyX2NsZWFyJyApLm9uKCAnY2xpY2sud3BiY190c19mb290ZXJfY2xlYXInLCAnLndwYmNfdHNfY2xlYXJfc2VsZWN0aW9uJywgZnVuY3Rpb24gKCBldmVudCApIHtcclxuXHRcdFx0ZXZlbnQucHJldmVudERlZmF1bHQoKTtcclxuXHRcdFx0Y2xlYXJfc2VsZWN0aW9uKCAkcGFnZSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCRwYWdlLm9uKCAnY2xpY2snLCAnLndwYmNfdHNfYmFyX2Jvb2tlZCcsIGZ1bmN0aW9uICggZXZlbnQgKSB7XHJcblx0XHRcdGhhbmRsZV9ib29rZWRfYmFyX2NsaWNrKCAkcGFnZSwgZXZlbnQgKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHQkKCBkb2N1bWVudCApLm9mZiggJ2NsaWNrLndwYmNfdHNfcmlnaHRiYXJfY29tbWFuZCcgKS5vbiggJ2NsaWNrLndwYmNfdHNfcmlnaHRiYXJfY29tbWFuZCcsICcud3BiY190c19yaWdodGJhcl9wYW5lbHMgW2RhdGEtd3BiYy10cy1jb21tYW5kXScsIGZ1bmN0aW9uICggZXZlbnQgKSB7XHJcblx0XHRcdGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRcdHJ1bl9jb21tYW5kKCAkcGFnZSwgJCggdGhpcyApLmF0dHIoICdkYXRhLXdwYmMtdHMtY29tbWFuZCcgKSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCQoIGRvY3VtZW50ICkub2ZmKCAnY2xpY2sud3BiY190c19yaWdodGJhcl9yYW5nZV9zaGlmdCcgKS5vbiggJ2NsaWNrLndwYmNfdHNfcmlnaHRiYXJfcmFuZ2Vfc2hpZnQnLCAnLndwYmNfdHNfcmlnaHRiYXJfcGFuZWxzIFtkYXRhLXdwYmMtdHMtcmFuZ2Utc2hpZnRdJywgZnVuY3Rpb24gKCBldmVudCApIHtcclxuXHRcdFx0ZXZlbnQucHJldmVudERlZmF1bHQoKTtcclxuXHRcdFx0c2hpZnRfZGF0ZV9yYW5nZSggJHBhZ2UsICQoIHRoaXMgKS5hdHRyKCAnZGF0YS13cGJjLXRzLXJhbmdlLXNoaWZ0JyApICk7XHJcblx0XHR9ICk7XHJcblxyXG5cdFx0JHBhZ2Uub24oICdtb3VzZWRvd24gdG91Y2hzdGFydCcsICcud3BiY190c19oYW5kbGUnLCBmdW5jdGlvbiAoIGV2ZW50ICkge1xyXG5cdFx0XHR2YXIgJHNlbGVjdGlvbiA9ICQoIHRoaXMgKS5jbG9zZXN0KCAnLndwYmNfdHNfc2VsZWN0aW9uJyApO1xyXG5cdFx0XHR2YXIgJGxhbmUgPSAkc2VsZWN0aW9uLmNsb3Nlc3QoICcud3BiY190c19sYW5lJyApO1xyXG5cdFx0XHRpc0RyYWdnaW5nID0gdHJ1ZTtcclxuXHRcdFx0cmVzaXplTW9kZSA9ICQoIHRoaXMgKS5oYXNDbGFzcyggJ3dwYmNfdHNfaGFuZGxlX3N0YXJ0JyApID8gJ3N0YXJ0JyA6ICdlbmQnO1xyXG5cdFx0XHRhY3RpdmVTZWxlY3Rpb25JZCA9ICRzZWxlY3Rpb24uYXR0ciggJ2RhdGEtd3BiYy10cy1zZWxlY3Rpb24taWQnICk7XHJcblx0XHRcdGRyYWdTZWxlY3Rpb25JZCA9IGFjdGl2ZVNlbGVjdGlvbklkO1xyXG5cdFx0XHRkcmFnU3RhcnRSb3cgPSAkbGFuZS5jbG9zZXN0KCAnLndwYmNfdHNfcm93JyApLmF0dHIoICdkYXRhLXdwYmMtdHMtcm93JyApO1xyXG5cdFx0XHRkcmFnU3RhcnRNaW51dGUgPSBtaW51dGVfZnJvbV9wb2ludGVyKCBldmVudCwgJGxhbmUgKTtcclxuXHRcdFx0cmVuZGVyX3NlbGVjdGlvbnMoICRwYWdlICk7XHJcblx0XHRcdGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRcdGV2ZW50LnN0b3BQcm9wYWdhdGlvbigpO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCRwYWdlLm9uKCAnbW91c2Vkb3duIHRvdWNoc3RhcnQnLCAnLndwYmNfdHNfc2VsZWN0aW9uOm5vdCgud3BiY190c19zZWxlY3Rpb25fdGVtcGxhdGUpJywgZnVuY3Rpb24gKCBldmVudCApIHtcclxuXHRcdFx0aWYgKCAkKCBldmVudC50YXJnZXQgKS5jbG9zZXN0KCAnLndwYmNfdHNfaGFuZGxlJyApLmxlbmd0aCApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHRcdFx0YWN0aXZlU2VsZWN0aW9uSWQgPSAkKCB0aGlzICkuYXR0ciggJ2RhdGEtd3BiYy10cy1zZWxlY3Rpb24taWQnICk7XHJcblx0XHRcdHJlbmRlcl9zZWxlY3Rpb25zKCAkcGFnZSApO1xyXG5cdFx0XHRldmVudC5zdG9wUHJvcGFnYXRpb24oKTtcclxuXHRcdH0gKTtcclxuXHJcblx0XHQkcGFnZS5vbiggJ21vdXNlZG93biB0b3VjaHN0YXJ0JywgJy53cGJjX3RzX2xhbmUnLCBmdW5jdGlvbiAoIGV2ZW50ICkge1xyXG5cdFx0XHR2YXIgJGxhbmUgPSAkKCB0aGlzICk7XHJcblx0XHRcdHZhciAkYmFyVGFyZ2V0ID0gJCggZXZlbnQudGFyZ2V0ICkuY2xvc2VzdCggJy53cGJjX3RzX2JhcicgKTtcclxuXHRcdFx0dmFyIHN0ZXA7XHJcblxyXG5cdFx0XHRpZiAoICQoIGV2ZW50LnRhcmdldCApLmNsb3Nlc3QoICcud3BiY190c19zZWxlY3Rpb246bm90KC53cGJjX3RzX3NlbGVjdGlvbl90ZW1wbGF0ZSknICkubGVuZ3RoICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cdFx0XHRpZiAoICRiYXJUYXJnZXQubGVuZ3RoICYmICEgaXNfYmFyX3NlbGVjdGFibGVfZm9yX3RpbWVfYWN0aW9uKCAkYmFyVGFyZ2V0ICkgKSB7XHJcblx0XHRcdFx0cmV0dXJuO1xyXG5cdFx0XHR9XHJcblxyXG5cdFx0XHRpc0RyYWdnaW5nID0gdHJ1ZTtcclxuXHRcdFx0cmVzaXplTW9kZSA9ICcnO1xyXG5cdFx0XHRkcmFnU3RhcnRSb3cgPSAkbGFuZS5jbG9zZXN0KCAnLndwYmNfdHNfcm93JyApLmF0dHIoICdkYXRhLXdwYmMtdHMtcm93JyApO1xyXG5cdFx0XHRkcmFnU3RhcnRNaW51dGUgPSBtaW51dGVfZnJvbV9wb2ludGVyKCBldmVudCwgJGxhbmUgKTtcclxuXHRcdFx0c3RlcCA9IGdldF9ncmlkX2NvbmZpZyggJGdyaWQgKS5zdGVwO1xyXG5cdFx0XHRkcmFnU2VsZWN0aW9uSWQgPSBjcmVhdGVfc2VsZWN0aW9uKCAkcGFnZSwgWyBkcmFnU3RhcnRSb3cgXSwgZHJhZ1N0YXJ0TWludXRlLCBkcmFnU3RhcnRNaW51dGUgKyBzdGVwICkuaWQ7XHJcblx0XHRcdHNob3dfbGl2ZV90aXAoICRwYWdlLCBldmVudCApO1xyXG5cdFx0XHRldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCQoIGRvY3VtZW50ICkub24oICdtb3VzZW1vdmUud3BiY190cyB0b3VjaG1vdmUud3BiY190cycsIGZ1bmN0aW9uICggZXZlbnQgKSB7XHJcblx0XHRcdHZhciBjdXJyZW50Um93O1xyXG5cdFx0XHR2YXIgcm93cztcclxuXHRcdFx0dmFyICRsYW5lO1xyXG5cdFx0XHR2YXIgbWludXRlO1xyXG5cdFx0XHR2YXIgaXRlbTtcclxuXHJcblx0XHRcdGlmICggISBpc0RyYWdnaW5nICkge1xyXG5cdFx0XHRcdHJldHVybjtcclxuXHRcdFx0fVxyXG5cclxuXHRcdFx0aXRlbSA9IGdldF9zZWxlY3Rpb25fYnlfaWQoIGRyYWdTZWxlY3Rpb25JZCApO1xyXG5cdFx0XHRpZiAoICEgaXRlbSApIHtcclxuXHRcdFx0XHRyZXR1cm47XHJcblx0XHRcdH1cclxuXHJcblx0XHRcdGN1cnJlbnRSb3cgPSByb3dfZnJvbV9wb2ludGVyKCAkcGFnZSwgZXZlbnQgKSB8fCBkcmFnU3RhcnRSb3c7XHJcblx0XHRcdHJvd3MgPSBnZXRfcm93c19iZXR3ZWVuKCAkcGFnZSwgZHJhZ1N0YXJ0Um93LCBjdXJyZW50Um93ICk7XHJcblx0XHRcdCRsYW5lID0gJHBhZ2UuZmluZCggJy53cGJjX3RzX3Jvd1tkYXRhLXdwYmMtdHMtcm93PVwiJyArIGRyYWdTdGFydFJvdyArICdcIl0gLndwYmNfdHNfbGFuZScgKTtcclxuXHRcdFx0bWludXRlID0gbWludXRlX2Zyb21fcG9pbnRlciggZXZlbnQsICRsYW5lICk7XHJcblxyXG5cdFx0XHRpZiAoICdzdGFydCcgPT09IHJlc2l6ZU1vZGUgKSB7XHJcblx0XHRcdFx0dXBkYXRlX3NlbGVjdGlvbiggJHBhZ2UsIGl0ZW0uaWQsIGl0ZW0ucm93cywgbWludXRlLCBpdGVtLmVuZCApO1xyXG5cdFx0XHR9IGVsc2UgaWYgKCAnZW5kJyA9PT0gcmVzaXplTW9kZSApIHtcclxuXHRcdFx0XHR1cGRhdGVfc2VsZWN0aW9uKCAkcGFnZSwgaXRlbS5pZCwgaXRlbS5yb3dzLCBpdGVtLnN0YXJ0LCBtaW51dGUgKTtcclxuXHRcdFx0fSBlbHNlIHtcclxuXHRcdFx0XHR1cGRhdGVfc2VsZWN0aW9uKCAkcGFnZSwgaXRlbS5pZCwgcm93cywgZHJhZ1N0YXJ0TWludXRlLCBtaW51dGUgKTtcclxuXHRcdFx0fVxyXG5cdFx0XHRkcmFnU2VsZWN0aW9uSWQgPSBhY3RpdmVTZWxlY3Rpb25JZDtcclxuXHJcblx0XHRcdHNob3dfbGl2ZV90aXAoICRwYWdlLCBldmVudCApO1xyXG5cdFx0XHRldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCQoIGRvY3VtZW50ICkub24oICdtb3VzZXVwLndwYmNfdHMgdG91Y2hlbmQud3BiY190cycsIGZ1bmN0aW9uICgpIHtcclxuXHRcdFx0aXNEcmFnZ2luZyA9IGZhbHNlO1xyXG5cdFx0XHRyZXNpemVNb2RlID0gJyc7XHJcblx0XHRcdGRyYWdTZWxlY3Rpb25JZCA9ICcnO1xyXG5cdFx0XHRoaWRlX2xpdmVfdGlwKCAkcGFnZSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCRwYWdlLm9uKCAnY2xpY2snLCAnLndwYmNfdHNfY2xlYXJfc2VsZWN0aW9uJywgZnVuY3Rpb24gKCBldmVudCApIHtcclxuXHRcdFx0ZXZlbnQucHJldmVudERlZmF1bHQoKTtcclxuXHRcdFx0Y2xlYXJfc2VsZWN0aW9uKCAkcGFnZSApO1xyXG5cdFx0fSApO1xyXG5cclxuXHRcdCQoIGRvY3VtZW50ICkub2ZmKCAnY2xpY2sud3BiY190c19yaWdodGJhcl9jbGVhcicgKS5vbiggJ2NsaWNrLndwYmNfdHNfcmlnaHRiYXJfY2xlYXInLCAnLndwYmNfdHNfcmlnaHRiYXJfcGFuZWxzIC53cGJjX3RzX2NsZWFyX3NlbGVjdGlvbicsIGZ1bmN0aW9uICggZXZlbnQgKSB7XHJcblx0XHRcdGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XHJcblx0XHRcdGNsZWFyX3NlbGVjdGlvbiggJHBhZ2UgKTtcclxuXHRcdH0gKTtcclxuXHR9XHJcblxyXG5cdHdpbmRvdy53cGJjX2F2YWlsYWJpbGl0eV90aW1lc2xvdHNfaW5pdCA9IGZ1bmN0aW9uICggY29udGV4dCApIHtcclxuXHRcdGluaXRfdGltZV9zbG90c19wYWdlKCBjb250ZXh0IHx8IGRvY3VtZW50LCB0cnVlICk7XHJcblx0fTtcclxuXHR3aW5kb3cud3BiY19hdmFpbGFiaWxpdHlfdGltZXNsb3RzX3NldF9jb250ZXh0ID0gc2V0X3RpbWVfc2xvdHNfY29udGV4dDtcclxuXHJcblx0JCggZnVuY3Rpb24gKCkge1xyXG5cdFx0aW5pdF9yaWdodGJhcl90YWJzKCk7XHJcblx0XHRpbml0X3RpbWVfc2xvdHNfcGFnZSggZG9jdW1lbnQsIGZhbHNlICk7XHJcblxyXG5cdFx0JCggZG9jdW1lbnQgKS5vbiggJ3dwYmNfYXZhaWxhYmlsaXR5X3RpbWVzbG90c19pbml0JywgZnVuY3Rpb24gKCBldmVudCwgY29udGV4dCApIHtcclxuXHRcdFx0aW5pdF90aW1lX3Nsb3RzX3BhZ2UoIGNvbnRleHQgfHwgZG9jdW1lbnQsIHRydWUgKTtcclxuXHRcdH0gKTtcclxuXHR9ICk7XHJcbn0oIGpRdWVyeSApICk7XHJcbiJdLCJtYXBwaW5ncyI6Ijs7QUFBQTtBQUNBO0FBQ0E7QUFDRSxXQUFXQSxDQUFDLEVBQUc7RUFDaEIsWUFBWTs7RUFFWixJQUFJQyxTQUFTLEdBQUcsQ0FBRSxFQUFFLEVBQUUsRUFBRSxFQUFFLEVBQUUsRUFBRSxFQUFFLEVBQUUsQ0FBQyxDQUFFO0VBQ3JDLElBQUlDLFdBQVcsR0FBRyxPQUFPO0VBQ3pCLElBQUlDLGVBQWUsR0FBRyxFQUFFO0VBQ3hCLElBQUlDLGlCQUFpQixHQUFHLEVBQUU7RUFDMUIsSUFBSUMsWUFBWSxHQUFHLEVBQUU7RUFDckIsSUFBSUMsZUFBZSxHQUFHLENBQUM7RUFDdkIsSUFBSUMsa0JBQWtCLEdBQUcsQ0FBQztFQUMxQixJQUFJQyxpQkFBaUIsR0FBRyxJQUFJO0VBQzVCLElBQUlDLG1CQUFtQixHQUFHLENBQUM7RUFDM0IsSUFBSUMsaUJBQWlCLEdBQUcsSUFBSTtFQUU1QixTQUFTQyxLQUFLQSxDQUFFQyxLQUFLLEVBQUc7SUFDdkIsT0FBTyxDQUFFQSxLQUFLLEdBQUcsRUFBRSxHQUFHLEdBQUcsR0FBRyxFQUFFLElBQUtBLEtBQUs7RUFDekM7RUFFQSxTQUFTQyxTQUFTQSxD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
