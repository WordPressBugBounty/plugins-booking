"use strict";

/*!
 * Generated using the Bootstrap Customizer (http://getbootstrap.com/customize/?id=f4b4c9cb85df757ca08c)
 * Config saved to config.json and https://gist.github.com/f4b4c9cb85df757ca08c
 */
if (typeof jQuery === 'undefined') {
  throw new Error('Bootstrap\'s JavaScript requires jQuery');
}
+function ($) {
  'use strict';

  var version = $.fn.jquery.split(' ')[0].split('.');
  if (version[0] < 2 && version[1] < 9 || version[0] == 1 && version[1] == 9 && version[2] < 1) {
    throw new Error('Bootstrap\'s JavaScript requires jQuery version 1.9.1 or higher');
  }
}(jQuery);

/* ========================================================================
 * Bootstrap: modal.js v3.3.5
 * http://getbootstrap.com/javascript/#modals
 * ========================================================================
 * Copyright 2011-2015 Twitter, Inc.
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/master/LICENSE)
 * ======================================================================== */

+function ($) {
  'use strict';

  // MODAL CLASS DEFINITION
  // ======================
  var focus_owner = null;
  var Modal = function (element, options) {
    var modal = this;
    this.options = options;
    this.$body = $(document.body);
    this.$element = $(element);
    this.$dialog = this.$element.find('.modal-dialog');
    this.$backdrop = null;
    this.isShown = null;
    this.originalBodyPad = null;
    this.scrollbarWidth = 0;
    this.ignoreBackdropClick = false;
    this.show_sequence = 0;
    this.focus_return_target = null;
    this.dismiss_handler = function (e) {
      modal.hide(e);
    };
    this.focus_handler = function (e) {
      if (modal.$element[0] !== e.target && !modal.$element.has(e.target).length) {
        modal.$element.trigger('focus');
      }
    };
    this.escape_handler = function (e) {
      if (e.key === 'Escape' || e.which === 27) modal.hide();
    };
    this.resize_handler = function (e) {
      modal.handleUpdate(e);
    };
    this.backdrop_handler = function (e) {
      if (modal.ignoreBackdropClick) {
        modal.ignoreBackdropClick = false;
        return;
      }
      if (e.target !== e.currentTarget) return;
      if (modal.options.backdrop === 'static') modal.$element[0].focus();else modal.hide();
    };
    this.dialog_mouseup_handler = function (e) {
      if ($(e.target).is(modal.$element)) modal.ignoreBackdropClick = true;
    };
    this.dialog_mousedown_handler = function () {
      modal.$element.off('mouseup.dismiss.wpbc.modal', modal.dialog_mouseup_handler).one('mouseup.dismiss.wpbc.modal', modal.dialog_mouseup_handler);
    };
    if (this.options.remote) {
      this.$element.find('.modal-content').load(this.options.remote, function () {
        modal.$element.trigger('loaded.wpbc.modal');
      });
    }
  };
  Modal.VERSION = '3.3.5';
  Modal.TRANSITION_DURATION = 300;
  Modal.BACKDROP_TRANSITION_DURATION = 150;
  Modal.DEFAULTS = {
    backdrop: true,
    keyboard: true,
    show: true,
    enforceFocus: true
  };
  Modal.prototype.toggle = function (_relatedTarget) {
    return this.isShown ? this.hide() : this.show(_relatedTarget);
  };

  /**
   * Show the dialog and remember its opener for the completed close.
   * @param {HTMLElement} [_relatedTarget] Visible control that should regain focus.
   * @returns {void}
   */
  Modal.prototype.show = function (_relatedTarget) {
    var that = this;
    var e = $.Event('show.wpbc.modal', {
      relatedTarget: _relatedTarget
    });
    this.$element.trigger(e);
    if (this.isShown || e.isDefaultPrevented()) return;
    var show_sequence = ++this.show_sequence;
    this.isShown = true;
    this.ignoreBackdropClick = false;
    this.focus_return_target = _relatedTarget;

    // A reopen can supersede the previous modal and backdrop transitions.
    if (this.originalBodyPad !== null) this.resetScrollbar();
    if (this.$backdrop) this.removeBackdrop();
    this.checkScrollbar();
    this.setScrollbar();
    this.$body.addClass('modal-open');
    this.escape();
    this.resize();
    this.$element.on('click.dismiss.wpbc.modal', '[data-dismiss="modal"]', this.dismiss_handler);
    this.$dialog.on('mousedown.dismiss.wpbc.modal', this.dialog_mousedown_handler);
    this.backdrop(function () {
      if (!that.isShown || that.show_sequence !== show_sequence) return;
      var transition = $.support.transition && that.$element.hasClass('fade');
      if (!that.$element.parent().length) {
        that.$element.appendTo(that.$body); // don't move modals dom position
      }
      that.$element.removeAttr('aria-hidden').show().scrollTop(0);
      that.adjustDialog();
      if (transition) {
        that.$element[0].offsetWidth; // force reflow
      }
      that.$element.addClass('in');
      if (that.options.enforceFocus !== false) {
        that.enforceFocus();
      }
      var e = $.Event('shown.wpbc.modal', {
        relatedTarget: _relatedTarget
      });
      transition ? that.$dialog // wait for modal to slide in
      .one('bsTransitionEnd', function () {
        if (that.isShown && that.show_sequence === show_sequence) {
          that.$element.trigger('focus').trigger(e);
        }
      }).emulateTransitionEnd(Modal.TRANSITION_DURATION) : that.$element.trigger('focus').trigger(e);
    });
  };
  Modal.prototype.hide = function (e) {
    var modal = this;
    var show_sequence = this.show_sequence;
    if (e) e.preventDefault();
    e = $.Event('hide.wpbc.modal');
    this.$element.trigger(e);
    if (!this.isShown || e.isDefaultPrevented()) return;
    this.isShown = false;
    this.escape();
    this.resize();
    if (focus_owner === this) {
      $(document).off('focusin.wpbc.modal', this.focus_handler);
      focus_owner = null;
    }
    this.$element.removeClass('in').off('click.dismiss.wpbc.modal', '[data-dismiss="modal"]', this.dismiss_handler).off('click.dismiss.wpbc.modal', this.backdrop_handler).off('mouseup.dismiss.wpbc.modal', this.dialog_mouseup_handler);
    this.$dialog.off('mousedown.dismiss.wpbc.modal', this.dialog_mousedown_handler);
    $.support.transition && this.$element.hasClass('fade') ? this.$element.one('bsTransitionEnd', function () {
      if (!modal.isShown && modal.show_sequence === show_sequence) modal.hideModal();
    }).emulateTransitionEnd(Modal.TRANSITION_DURATION) : this.hideModal();
  };
  Modal.prototype.enforceFocus = function () {
    // Only the most recently opened modal should redirect document focus.
    if (focus_owner) $(document).off('focusin.wpbc.modal', focus_owner.focus_handler);
    focus_owner = this;
    $(document).on('focusin.wpbc.modal', this.focus_handler);
  };
  Modal.prototype.escape = function () {
    this.$element.off('keydown.dismiss.wpbc.modal', this.escape_handler);
    if (this.isShown && this.options.keyboard) {
      this.$element.on('keydown.dismiss.wpbc.modal', this.escape_handler);
    }
  };
  Modal.prototype.resize = function () {
    $(window).off('resize.wpbc.modal', this.resize_handler);
    if (this.isShown) {
      $(window).on('resize.wpbc.modal', this.resize_handler);
    }
  };
  Modal.prototype.hideModal = function () {
    var that = this;
    var show_sequence = this.show_sequence;
    this.$element.hide().attr('aria-hidden', 'true');
    this.backdrop(function () {
      if (that.isShown || that.show_sequence !== show_sequence) return;
      that.$body.removeClass('modal-open');
      that.resetAdjustments();
      that.resetScrollbar();
      that.originalBodyPad = null;
      var $focus_return_target = $(that.focus_return_target);
      that.focus_return_target = null;
      if (!focus_owner && $focus_return_target.is(':visible') && !$focus_return_target.is(':disabled')) {
        $focus_return_target.trigger('focus');
      }
      that.$element.trigger('hidden.wpbc.modal');
    });
  };
  Modal.prototype.removeBackdrop = function () {
    this.$backdrop && this.$backdrop.remove();
    this.$backdrop = null;
  };
  Modal.prototype.backdrop = function (callback) {
    var that = this;
    var animate = this.$element.hasClass('fade') ? 'fade' : '';
    if (this.isShown && this.options.backdrop) {
      var doAnimate = $.support.transition && animate;
      this.$backdrop = $(document.createElement('div')).addClass('modal-backdrop ' + animate).appendTo(this.$body);
      this.$element.on('click.dismiss.wpbc.modal', this.backdrop_handler);
      if (doAnimate) this.$backdrop[0].offsetWidth; // force reflow

      this.$backdrop.addClass('in');
      if (!callback) return;
      doAnimate ? this.$backdrop.one('bsTransitionEnd', callback).emulateTransitionEnd(Modal.BACKDROP_TRANSITION_DURATION) : callback();
    } else if (!this.isShown && this.$backdrop) {
      var $closing_backdrop = this.$backdrop.removeClass('in');
      var callbackRemove = function () {
        if (that.$backdrop !== $closing_backdrop) return;
        that.removeBackdrop();
        callback && callback();
      };
      $.support.transition && this.$element.hasClass('fade') ? $closing_backdrop.one('bsTransitionEnd', callbackRemove).emulateTransitionEnd(Modal.BACKDROP_TRANSITION_DURATION) : callbackRemove();
    } else if (callback) {
      callback();
    }
  };

  // these following methods are used to handle overflowing modals

  Modal.prototype.handleUpdate = function () {
    this.adjustDialog();
  };
  Modal.prototype.adjustDialog = function () {
    var modalIsOverflowing = this.$element[0].scrollHeight > document.documentElement.clientHeight;
    this.$element.css({
      paddingLeft: !this.bodyIsOverflowing && modalIsOverflowing ? this.scrollbarWidth : '',
      paddingRight: this.bodyIsOverflowing && !modalIsOverflowing ? this.scrollbarWidth : ''
    });
  };
  Modal.prototype.resetAdjustments = function () {
    this.$element.css({
      paddingLeft: '',
      paddingRight: ''
    });
  };
  Modal.prototype.checkScrollbar = function () {
    var fullWindowWidth = window.innerWidth;
    if (!fullWindowWidth) {
      // workaround for missing window.innerWidth in IE8
      var documentElementRect = document.documentElement.getBoundingClientRect();
      fullWindowWidth = documentElementRect.right - Math.abs(documentElementRect.left);
    }
    this.bodyIsOverflowing = document.body.clientWidth < fullWindowWidth;
    this.scrollbarWidth = this.measureScrollbar();
  };
  Modal.prototype.setScrollbar = function () {
    var bodyPad = parseInt(this.$body.css('padding-right') || 0, 10);
    this.originalBodyPad = document.body.style.paddingRight || '';
    if (this.bodyIsOverflowing) this.$body.css('padding-right', bodyPad + this.scrollbarWidth);
  };
  Modal.prototype.resetScrollbar = function () {
    this.$body.css('padding-right', this.originalBodyPad);
  };
  Modal.prototype.measureScrollbar = function () {
    // thx walsh
    var scrollDiv = document.createElement('div');
    scrollDiv.className = 'modal-scrollbar-measure';
    this.$body.append(scrollDiv);
    var scrollbarWidth = scrollDiv.offsetWidth - scrollDiv.clientWidth;
    this.$body[0].removeChild(scrollDiv);
    return scrollbarWidth;
  };

  // MODAL PLUGIN DEFINITION
  // =======================

  function Plugin(option, _relatedTarget) {
    return this.each(function () {
      var $this = $(this);
      var data = $this.data('wpbc.modal');
      var options = $.extend({}, Modal.DEFAULTS, $this.data(), typeof option == 'object' && option);
      if (!data) $this.data('wpbc.modal', data = new Modal(this, options));
      if (typeof option == 'string') data[option](_relatedTarget);else if (options.show) data.show(_relatedTarget);
    });
  }
  var old = $.fn.wpbc_my_modal;
  $.fn.wpbc_my_modal = Plugin;
  $.fn.wpbc_my_modal.Constructor = Modal;

  // MODAL NO CONFLICT
  // =================

  $.fn.wpbc_my_modal.noConflict = function () {
    $.fn.wpbc_my_modal = old;
    return this;
  };

  // MODAL DATA-API
  // ==============

  $(document).on('click.wpbc.modal.data-api', '[data-toggle="wpbc_my_modal"]', function (e) {
    var $this = $(this);
    var href = $this.attr('href');
    var $target = $($this.attr('data-target') || href && href.replace(/.*(?=#[^\s]+$)/, '')); // strip for ie7
    var modal = $target.data('wpbc.modal');
    var option = modal ? 'toggle' : $.extend({
      remote: !/#/.test(href) && href
    }, $target.data(), $this.data());
    if ($this.is('a')) e.preventDefault();
    Plugin.call($target, option, this);
  });
}(jQuery);
+function ($) {
  'use strict';

  // DROPDOWN CLASS DEFINITION
  // =========================
  var backdrop = '.dropdown-backdrop';
  var toggle = '[data-toggle="wpbc_dropdown"]';
  var Dropdown = function (element) {
    $(element).on('click.wpbc.dropdown', this.toggle);
  };
  Dropdown.VERSION = '3.3.5';
  function getParent($this) {
    var selector = $this.attr('data-target');
    if (!selector) {
      selector = $this.attr('href');
      selector = selector && /#[A-Za-z]/.test(selector) && selector.replace(/.*(?=#[^\s]*$)/, ''); // strip for ie7
    }
    var $parent = selector && $(selector);
    return $parent && $parent.length ? $parent : $this.parent();
  }
  function clearMenus(e) {
    if (e && e.which === 3) return;
    $(backdrop).remove();
    $(toggle).each(function () {
      var $this = $(this);
      var $parent = getParent($this);
      var relatedTarget = {
        relatedTarget: this
      };
      if (!$parent.hasClass('open')) return;
      if (e && e.type == 'click' && /input|textarea/i.test(e.target.tagName) && $.contains($parent[0], e.target)) return;
      $parent.trigger(e = $.Event('hide.wpbc.dropdown', relatedTarget));
      if (e.isDefaultPrevented()) return;
      $this.attr('aria-expanded', 'false');
      $parent.removeClass('open').trigger('hidden.wpbc.dropdown', relatedTarget);
    });
  }
  Dropdown.prototype.toggle = function (e) {
    var $this = $(this);
    if ($this.is('.disabled, :disabled')) return;
    var $parent = getParent($this);
    var isActive = $parent.hasClass('open');
    clearMenus();
    if (!isActive) {
      if ('ontouchstart' in document.documentElement && !$parent.closest('.navbar-nav').length) {
        // if mobile we use a backdrop because click events don't delegate
        $(document.createElement('div')).addClass('dropdown-backdrop').insertAfter($(this)).on('click', clearMenus);
      }
      var relatedTarget = {
        relatedTarget: this
      };
      $parent.trigger(e = $.Event('show.wpbc.dropdown', relatedTarget));
      if (e.isDefaultPrevented()) return;
      $this.trigger('focus').attr('aria-expanded', 'true');
      $parent.toggleClass('open').trigger('shown.wpbc.dropdown', relatedTarget);
    }
    return false;
  };
  Dropdown.prototype.keydown = function (e) {
    if (!/(38|40|27|32)/.test(e.which) || /input|textarea/i.test(e.target.tagName)) return;
    var $this = $(this);
    e.preventDefault();
    e.stopPropagation();
    if ($this.is('.disabled, :disabled')) return;
    var $parent = getParent($this);
    var isActive = $parent.hasClass('open');
    if (!isActive && e.which != 27 || isActive && e.which == 27) {
      if (e.which == 27) $parent.find(toggle).trigger('focus');
      return $this.trigger('click');
    }
    var desc = ' li:not(.disabled):visible a';
    var $items = $parent.find('.dropdown-menu' + desc + ',.ui_dropdown_menu' + desc);
    if (!$items.length) return;
    var index = $items.index(e.target);
    if (e.which == 38 && index > 0) index--; // up
    if (e.which == 40 && index < $items.length - 1) index++; // down
    if (!~index) index = 0;
    $items.eq(index).trigger('focus');
  };

  // DROPDOWN PLUGIN DEFINITION
  // ==========================

  function Plugin(option) {
    return this.each(function () {
      var $this = $(this);
      var data = $this.data('wpbc.dropdown');
      if (!data) $this.data('wpbc.dropdown', data = new Dropdown(this));
      if (typeof option == 'string') data[option].call($this);
    });
  }
  var old = $.fn.wpbc_dropdown;
  $.fn.wpbc_dropdown = Plugin;
  $.fn.wpbc_dropdown.Constructor = Dropdown;

  // DROPDOWN NO CONFLICT
  // ====================

  $.fn.wpbc_dropdown.noConflict = function () {
    $.fn.wpbc_dropdown = old;
    return this;
  };

  // APPLY TO STANDARD DROPDOWN ELEMENTS
  // ===================================

  $(document).on('click.wpbc.dropdown.data-api', clearMenus).on('click.wpbc.dropdown.data-api', '.dropdown form', function (e) {
    e.stopPropagation();
  }).on('click.wpbc.dropdown.data-api', toggle, Dropdown.prototype.toggle).on('keydown.wpbc.dropdown.data-api', toggle, Dropdown.prototype.keydown).on('keydown.wpbc.dropdown.data-api', '.dropdown-menu', Dropdown.prototype.keydown).on('keydown.wpbc.dropdown.data-api', '.ui_dropdown_menu', Dropdown.prototype.keydown);
}(jQuery);
//# sourceMappingURL=data:application/json;charset=utf8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmVuZG9ycy9fY3VzdG9tL2Ryb3Bkb3duX21vZGFsL19vdXQvZHJvcGRvd25fbW9kYWwuanMiLCJuYW1lcyI6WyJqUXVlcnkiLCJFcnJvciIsIiQiLCJ2ZXJzaW9uIiwiZm4iLCJqcXVlcnkiLCJzcGxpdCIsImZvY3VzX293bmVyIiwiTW9kYWwiLCJlbGVtZW50Iiwib3B0aW9ucyIsIm1vZGFsIiwiJGJvZHkiLCJkb2N1bWVudCIsImJvZHkiLCIkZWxlbWVudCIsIiRkaWFsb2ciLCJmaW5kIiwiJGJhY2tkcm9wIiwiaXNTaG93biIsIm9yaWdpbmFsQm9keVBhZCIsInNjcm9sbGJhcldpZHRoIiwiaWdub3JlQmFja2Ryb3BDbGljayIsInNob3dfc2VxdWVuY2UiLCJmb2N1c19yZXR1cm5fdGFyZ2V0IiwiZGlzbWlzc19oYW5kbGVyIiwiZSIsImhpZGUiLCJmb2N1c19oYW5kbGVyIiwidGFyZ2V0IiwiaGFzIiwibGVuZ3RoIiwidHJpZ2dlciIsImVzY2FwZV9oYW5kbGVyIiwia2V5Iiwid2hpY2giLCJyZXNpemVfaGFuZGxlciIsImhhbmRsZVVwZGF0ZSIsImJhY2tkcm9wX2hhbmRsZXIiLCJjdXJyZW50VGFyZ2V0IiwiYmFja2Ryb3AiLCJmb2N1cyIsImRpYWxvZ19tb3VzZXVwX2hhbmRsZXIiLCJpcyIsImRpYWxvZ19tb3VzZWRvd25faGFuZGxlciIsIm9mZiIsIm9uZSIsInJlbW90ZSIsImxvYWQiLCJWRVJTSU9OIiwiVFJBTlNJVElPTl9EVVJBVElPTiIsIkJBQ0tEUk9QX1RSQU5TSVRJT05fRFVSQVRJT04iLCJERUZBVUxUUyIsImtleWJvYXJkIiwic2hvdyIsImVuZm9yY2VGb2N1cyIsInByb3RvdHlwZSIsInRvZ2dsZSIsIl9yZWxhdGVkVGFyZ2V0IiwidGhhdCIsIkV2ZW50IiwicmVsYXRlZFRhcmdldCIsImlzRGVmYXVsdFByZXZlbnRlZCIsInJlc2V0U2Nyb2xsYmFyIiwicmVtb3ZlQmFja2Ryb3AiLCJjaGVja1Njcm9sbGJhciIsInNldFNjcm9sbGJhciIsImFkZENsYXNzIiwiZXNjYXBlIiwicmVzaXplIiwib24iLCJ0cmFuc2l0aW9uIiwic3VwcG9ydCIsImhhc0NsYXNzIiwicGFyZW50IiwiYXBwZW5kVG8iLCJyZW1vdmVBdHRyIiwic2Nyb2xsVG9wIiwiYWRqdXN0RGlhbG9nIiwib2Zmc2V0V2lkdGgiLCJlbXVsYXRlVHJhbnNpdGlvbkVuZCIsInByZXZlbnREZWZhdWx0IiwicmVtb3ZlQ2xhc3MiLCJoaWRlTW9kYWwiLCJ3aW5kb3ciLCJhdHRyIiwicmVzZXRBZGp1c3RtZW50cyIsIiRmb2N1c19yZXR1cm5fdGFyZ2V0IiwicmVtb3ZlIiwiY2FsbGJhY2siLCJhbmltYXRlIiwiZG9BbmltYXRlIiwiY3JlYXRlRWxlbWVudCIsIiRjbG9zaW5nX2JhY2tkcm9wIiwiY2FsbGJhY2tSZW1vdmUiLCJtb2RhbElzT3ZlcmZsb3dpbmciLCJzY3JvbGxIZWlnaHQiLCJkb2N1bWVudEVsZW1lbnQiLCJjbGllbnRIZWlnaHQiLCJjc3MiLCJwYWRkaW5nTGVmdCIsImJvZHlJc092ZXJmbG93aW5nIiwicGFkZGluZ1JpZ2h0IiwiZnVsbFdpbmRvd1dpZHRoIiwiaW5uZXJXaWR0aCIsImRvY3VtZW50RWxlbWVudFJlY3QiLCJnZXRCb3VuZGluZ0NsaWVudFJlY3QiLCJyaWdodCIsIk1hdGgiLCJhYnMiLCJsZWZ0IiwiY2xpZW50V2lkdGgiLCJtZWFzdXJlU2Nyb2xsYmFyIiwiYm9keVBhZCIsInBhcnNlSW50Iiwic3R5bGUiLCJzY3JvbGxEaXYiLCJjbGFzc05hbWUiLCJhcHBlbmQiLCJyZW1vdmVDaGlsZCIsIlBsdWdpbiIsIm9wdGlvbiIsImVhY2giLCIkdGhpcyIsImRhdGEiLCJleHRlbmQiLCJvbGQiLCJ3cGJjX215X21vZGFsIiwiQ29uc3RydWN0b3IiLCJub0NvbmZsaWN0IiwiaHJlZiIsIiR0YXJnZXQiLCJyZXBsYWNlIiwidGVzdCIsImNhbGwiLCJEcm9wZG93biIsImdldFBhcmVudCIsInNlbGVjdG9yIiwiJHBhcmVudCIsImNsZWFyTWVudXMiLCJ0eXBlIiwidGFnTmFtZSIsImNvbnRhaW5zIiwiaXNBY3RpdmUiLCJjbG9zZXN0IiwiaW5zZXJ0QWZ0ZXIiLCJ0b2dnbGVDbGFzcyIsImtleWRvd24iLCJzdG9wUHJvcGFnYXRpb24iLCJkZXNjIiwiJGl0ZW1zIiwiaW5kZXgiLCJlcSIsIndwYmNfZHJvcGRvd24iXSwic291cmNlcyI6WyJ2ZW5kb3JzL19jdXN0b20vZHJvcGRvd25fbW9kYWwvX3NyYy9kcm9wZG93bl9tb2RhbC5qcyJdLCJzb3VyY2VzQ29udGVudCI6WyIvKiFcclxuICogR2VuZXJhdGVkIHVzaW5nIHRoZSBCb290c3RyYXAgQ3VzdG9taXplciAoaHR0cDovL2dldGJvb3RzdHJhcC5jb20vY3VzdG9taXplLz9pZD1mNGI0YzljYjg1ZGY3NTdjYTA4YylcclxuICogQ29uZmlnIHNhdmVkIHRvIGNvbmZpZy5qc29uIGFuZCBodHRwczovL2dpc3QuZ2l0aHViLmNvbS9mNGI0YzljYjg1ZGY3NTdjYTA4Y1xyXG4gKi9cclxuaWYgKHR5cGVvZiBqUXVlcnkgPT09ICd1bmRlZmluZWQnKSB7XHJcbiAgdGhyb3cgbmV3IEVycm9yKCdCb290c3RyYXBcXCdzIEphdmFTY3JpcHQgcmVxdWlyZXMgalF1ZXJ5JylcclxufVxyXG4rZnVuY3Rpb24gKCQpIHtcclxuICAndXNlIHN0cmljdCc7XHJcbiAgdmFyIHZlcnNpb24gPSAkLmZuLmpxdWVyeS5zcGxpdCgnICcpWzBdLnNwbGl0KCcuJylcclxuICBpZiAoKHZlcnNpb25bMF0gPCAyICYmIHZlcnNpb25bMV0gPCA5KSB8fCAodmVyc2lvblswXSA9PSAxICYmIHZlcnNpb25bMV0gPT0gOSAmJiB2ZXJzaW9uWzJdIDwgMSkpIHtcclxuICAgIHRocm93IG5ldyBFcnJvcignQm9vdHN0cmFwXFwncyBKYXZhU2NyaXB0IHJlcXVpcmVzIGpRdWVyeSB2ZXJzaW9uIDEuOS4xIG9yIGhpZ2hlcicpXHJcbiAgfVxyXG59KGpRdWVyeSk7XHJcblxyXG4vKiA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cclxuICogQm9vdHN0cmFwOiBtb2RhbC5qcyB2My4zLjVcclxuICogaHR0cDovL2dldGJvb3RzdHJhcC5jb20vamF2YXNjcmlwdC8jbW9kYWxzXHJcbiAqID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxyXG4gKiBDb3B5cmlnaHQgMjAxMS0yMDE1IFR3aXR0ZXIsIEluYy5cclxuICogTGljZW5zZWQgdW5kZXIgTUlUIChodHRwczovL2dpdGh1Yi5jb20vdHdicy9ib290c3RyYXAvYmxvYi9tYXN0ZXIvTElDRU5TRSlcclxuICogPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09ICovXHJcblxyXG5cclxuK2Z1bmN0aW9uICgkKSB7XHJcbiAgJ3VzZSBzdHJpY3QnO1xyXG5cclxuICAvLyBNT0RBTCBDTEFTUyBERUZJTklUSU9OXHJcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PVxyXG5cclxuICB2YXIgZm9jdXNfb3duZXIgPSBudWxsXHJcblxyXG4gIHZhciBNb2RhbCA9IGZ1bmN0aW9uIChlbGVtZW50LCBvcHRpb25zKSB7XHJcbiAgICB2YXIgbW9kYWwgPSB0aGlzXHJcblxyXG4gICAgdGhpcy5vcHRpb25zICAgICAgICAgICAgID0gb3B0aW9uc1xyXG4gICAgdGhpcy4kYm9keSAgICAgICAgICAgICAgID0gJChkb2N1bWVudC5ib2R5KVxyXG4gICAgdGhpcy4kZWxlbWVudCAgICAgICAgICAgID0gJChlbGVtZW50KVxyXG4gICAgdGhpcy4kZGlhbG9nICAgICAgICAgICAgID0gdGhpcy4kZWxlbWVudC5maW5kKCcubW9kYWwtZGlhbG9nJylcclxuICAgIHRoaXMuJGJhY2tkcm9wICAgICAgICAgICA9IG51bGxcclxuICAgIHRoaXMuaXNTaG93biAgICAgICAgICAgICA9IG51bGxcclxuICAgIHRoaXMub3JpZ2luYWxCb2R5UGFkICAgICA9IG51bGxcclxuICAgIHRoaXMuc2Nyb2xsYmFyV2lkdGggICAgICA9IDBcclxuICAgIHRoaXMuaWdub3JlQmFja2Ryb3BDbGljayA9IGZhbHNlXHJcbiAgICB0aGlzLnNob3dfc2VxdWVuY2UgICAgICAgPSAwXHJcbiAgICB0aGlzLmZvY3VzX3JldHVybl90YXJnZXQgID0gbnVsbFxyXG5cclxuICAgIHRoaXMuZGlzbWlzc19oYW5kbGVyID0gZnVuY3Rpb24gKGUpIHtcclxuICAgICAgbW9kYWwuaGlkZShlKVxyXG4gICAgfVxyXG5cclxuICAgIHRoaXMuZm9jdXNfaGFuZGxlciA9IGZ1bmN0aW9uIChlKSB7XHJcbiAgICAgIGlmIChtb2RhbC4kZWxlbWVudFswXSAhPT0gZS50YXJnZXQgJiYgIW1vZGFsLiRlbGVtZW50LmhhcyhlLnRhcmdldCkubGVuZ3RoKSB7XHJcbiAgICAgICAgbW9kYWwuJGVsZW1lbnQudHJpZ2dlcignZm9jdXMnKVxyXG4gICAgICB9XHJcbiAgICB9XHJcblxyXG4gICAgdGhpcy5lc2NhcGVfaGFuZGxlciA9IGZ1bmN0aW9uIChlKSB7XHJcbiAgICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScgfHwgZS53aGljaCA9PT0gMjcpIG1vZGFsLmhpZGUoKVxyXG4gICAgfVxyXG5cclxuICAgIHRoaXMucmVzaXplX2hhbmRsZXIgPSBmdW5jdGlvbiAoZSkge1xyXG4gICAgICBtb2RhbC5oYW5kbGVVcGRhdGUoZSlcclxuICAgIH1cclxuXHJcbiAgICB0aGlzLmJhY2tkcm9wX2hhbmRsZXIgPSBmdW5jdGlvbiAoZSkge1xyXG4gICAgICBpZiAobW9kYWwuaWdub3JlQmFja2Ryb3BDbGljaykge1xyXG4gICAgICAgIG1vZGFsLmlnbm9yZUJhY2tkcm9wQ2xpY2sgPSBmYWxzZVxyXG4gICAgICAgIHJldHVyblxyXG4gICAgICB9XHJcbiAgICAgIGlmIChlLnRhcmdldCAhPT0gZS5jdXJyZW50VGFyZ2V0KSByZXR1cm5cclxuICAgICAgaWYgKG1vZGFsLm9wdGlvbnMuYmFja2Ryb3AgPT09ICdzdGF0aWMnKSBtb2RhbC4kZWxlbWVudFswXS5mb2N1cygpXHJcbiAgICAgIGVsc2UgbW9kYWwuaGlkZSgpXHJcbiAgICB9XHJcblxyXG4gICAgdGhpcy5kaWFsb2dfbW91c2V1cF9oYW5kbGVyID0gZnVuY3Rpb24gKGUpIHtcclxuICAgICAgaWYgKCQoZS50YXJnZXQpLmlzKG1vZGFsLiRlbGVtZW50KSkgbW9kYWwuaWdub3JlQmFja2Ryb3BDbGljayA9IHRydWVcclxuICAgIH1cclxuXHJcbiAgICB0aGlzLmRpYWxvZ19tb3VzZWRvd25faGFuZGxlciA9IGZ1bmN0aW9uICgpIHtcclxuICAgICAgbW9kYWwuJGVsZW1lbnRcclxuICAgICAgICAub2ZmKCdtb3VzZXVwLmRpc21pc3Mud3BiYy5tb2RhbCcsIG1vZGFsLmRpYWxvZ19tb3VzZXVwX2hhbmRsZXIpXHJcbiAgICAgICAgLm9uZSgnbW91c2V1cC5kaXNtaXNzLndwYmMubW9kYWwnLCBtb2RhbC5kaWFsb2dfbW91c2V1cF9oYW5kbGVyKVxyXG4gICAgfVxyXG5cclxuICAgIGlmICh0aGlzLm9wdGlvbnMucmVtb3RlKSB7XHJcbiAgICAgIHRoaXMuJGVsZW1lbnRcclxuICAgICAgICAuZmluZCgnLm1vZGFsLWNvbnRlbnQnKVxyXG4gICAgICAgIC5sb2FkKHRoaXMub3B0aW9ucy5yZW1vdGUsIGZ1bmN0aW9uICgpIHtcclxuICAgICAgICAgIG1vZGFsLiRlbGVtZW50LnRyaWdnZXIoJ2xvYWRlZC53cGJjLm1vZGFsJylcclxuICAgICAgICB9KVxyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgTW9kYWwuVkVSU0lPTiAgPSAnMy4zLjUnXHJcblxyXG4gIE1vZGFsLlRSQU5TSVRJT05fRFVSQVRJT04gPSAzMDBcclxuICBNb2RhbC5CQUNLRFJPUF9UUkFOU0lUSU9OX0RVUkFUSU9OID0gMTUwXHJcblxyXG4gIE1vZGFsLkRFRkFVTFRTID0ge1xyXG4gICAgYmFja2Ryb3A6IHRydWUsXHJcbiAgICBrZXlib2FyZDogdHJ1ZSxcclxuICAgIHNob3c6IHRydWUsXHJcbiAgICBlbmZvcmNlRm9jdXM6IHRydWVcclxuICB9XHJcblxyXG4gIE1vZGFsLnByb3RvdHlwZS50b2dnbGUgPSBmdW5jdGlvbiAoX3JlbGF0ZWRUYXJnZXQpIHtcclxuICAgIHJldHVybiB0aGlzLmlzU2hvd24gPyB0aGlzLmhpZGUoKSA6IHRoaXMuc2hvdyhfcmVsYXRlZFRhcmdldClcclxuICB9XHJcblxyXG4gIC8qKlxyXG4gICAqIFNob3cgdGhlIGRpYWxvZyBhbmQgcmVtZW1iZXIgaXRzIG9wZW5lciBmb3IgdGhlIGNvbXBsZXRlZCBjbG9zZS5cclxuICAgKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBbX3JlbGF0ZWRUYXJnZXRdIFZpc2libGUgY29udHJvbCB0aGF0IHNob3VsZCByZWdhaW4gZm9jdXMuXHJcbiAgICogQHJldHVybnMge3ZvaWR9XHJcbiAgICovXHJcbiAgTW9kYWwucHJvdG90eXBlLnNob3cgPSBmdW5jdGlvbiAoX3JlbGF0ZWRUYXJnZXQpIHtcclxuICAgIHZhciB0aGF0ID0gdGhpc1xyXG4gICAgdmFyIGUgICAgPSAkLkV2ZW50KCdzaG93LndwYmMubW9kYWwnLCB7IHJlbGF0ZWRUYXJnZXQ6IF9yZWxhdGVkVGFyZ2V0IH0pXHJcblxyXG4gICAgdGhpcy4kZWxlbWVudC50cmlnZ2VyKGUpXHJcblxyXG4gICAgaWYgKHRoaXMuaXNTaG93biB8fCBlLmlzRGVmYXVsdFByZXZlbnRlZCgpKSByZXR1cm5cclxuXHJcbiAgICB2YXIgc2hvd19zZXF1ZW5jZSA9ICsrdGhpcy5zaG93X3NlcXVlbmNlXHJcbiAgICB0aGlzLmlzU2hvd24gPSB0cnVlXHJcbiAgICB0aGlzLmlnbm9yZUJhY2tkcm9wQ2xpY2sgPSBmYWxzZVxyXG4gICAgdGhpcy5mb2N1c19yZXR1cm5fdGFyZ2V0ID0gX3JlbGF0ZWRUYXJnZXRcclxuXHJcbiAgICAvLyBBIHJlb3BlbiBjYW4gc3VwZXJzZWRlIHRoZSBwcmV2aW91cyBtb2RhbCBhbmQgYmFja2Ryb3AgdHJhbnNpdGlvbnMuXHJcbiAgICBpZiAodGhpcy5vcmlnaW5hbEJvZHlQYWQgIT09IG51bGwpIHRoaXMucmVzZXRTY3JvbGxiYXIoKVxyXG4gICAgaWYgKHRoaXMuJGJhY2tkcm9wKSB0aGlzLnJlbW92ZUJhY2tkcm9wKClcclxuXHJcbiAgICB0aGlzLmNoZWNrU2Nyb2xsYmFyKClcclxuICAgIHRoaXMuc2V0U2Nyb2xsYmFyKClcclxuICAgIHRoaXMuJGJvZHkuYWRkQ2xhc3MoJ21vZGFsLW9wZW4nKVxyXG5cclxuICAgIHRoaXMuZXNjYXBlKClcclxuICAgIHRoaXMucmVzaXplKClcclxuXHJcbiAgICB0aGlzLiRlbGVtZW50Lm9uKCdjbGljay5kaXNtaXNzLndwYmMubW9kYWwnLCAnW2RhdGEtZGlzbWlzcz1cIm1vZGFsXCJdJywgdGhpcy5kaXNtaXNzX2hhbmRsZXIpXHJcbiAgICB0aGlzLiRkaWFsb2cub24oJ21vdXNlZG93bi5kaXNtaXNzLndwYmMubW9kYWwnLCB0aGlzLmRpYWxvZ19tb3VzZWRvd25faGFuZGxlcilcclxuXHJcbiAgICB0aGlzLmJhY2tkcm9wKGZ1bmN0aW9uICgpIHtcclxuICAgICAgaWYgKCF0aGF0LmlzU2hvd24gfHwgdGhhdC5zaG93X3NlcXVlbmNlICE9PSBzaG93X3NlcXVlbmNlKSByZXR1cm5cclxuXHJcbiAgICAgIHZhciB0cmFuc2l0aW9uID0gJC5zdXBwb3J0LnRyYW5zaXRpb24gJiYgdGhhdC4kZWxlbWVudC5oYXNDbGFzcygnZmFkZScpXHJcblxyXG4gICAgICBpZiAoIXRoYXQuJGVsZW1lbnQucGFyZW50KCkubGVuZ3RoKSB7XHJcbiAgICAgICAgdGhhdC4kZWxlbWVudC5hcHBlbmRUbyh0aGF0LiRib2R5KSAvLyBkb24ndCBtb3ZlIG1vZGFscyBkb20gcG9zaXRpb25cclxuICAgICAgfVxyXG5cclxuICAgICAgdGhhdC4kZWxlbWVudFxyXG4gICAgICAgIC5yZW1vdmVBdHRyKCdhcmlhLWhpZGRlbicpXHJcbiAgICAgICAgLnNob3coKVxyXG4gICAgICAgIC5zY3JvbGxUb3AoMClcclxuXHJcbiAgICAgIHRoYXQuYWRqdXN0RGlhbG9nKClcclxuXHJcbiAgICAgIGlmICh0cmFuc2l0aW9uKSB7XHJcbiAgICAgICAgdGhhdC4kZWxlbWVudFswXS5vZmZzZXRXaWR0aCAvLyBmb3JjZSByZWZsb3dcclxuICAgICAgfVxyXG5cclxuICAgICAgdGhhdC4kZWxlbWVudC5hZGRDbGFzcygnaW4nKVxyXG5cclxuXHRcdGlmICggdGhhdC5vcHRpb25zLmVuZm9yY2VGb2N1cyAhPT0gZmFsc2UgKSB7XHJcblx0XHRcdHRoYXQuZW5mb3JjZUZvY3VzKCk7XHJcblx0XHR9XHJcblxyXG4gICAgICB2YXIgZSA9ICQuRXZlbnQoJ3Nob3duLndwYmMubW9kYWwnLCB7IHJlbGF0ZWRUYXJnZXQ6IF9yZWxhdGVkVGFyZ2V0IH0pXHJcblxyXG4gICAgICB0cmFuc2l0aW9uID9cclxuICAgICAgICB0aGF0LiRkaWFsb2cgLy8gd2FpdCBmb3IgbW9kYWwgdG8gc2xpZGUgaW5cclxuICAgICAgICAgIC5vbmUoJ2JzVHJhbnNpdGlvbkVuZCcsIGZ1bmN0aW9uICgpIHtcclxuICAgICAgICAgICAgaWYgKHRoYXQuaXNTaG93biAmJiB0aGF0LnNob3dfc2VxdWVuY2UgPT09IHNob3dfc2VxdWVuY2UpIHtcclxuICAgICAgICAgICAgICB0aGF0LiRlbGVtZW50LnRyaWdnZXIoJ2ZvY3VzJykudHJpZ2dlcihlKVxyXG4gICAgICAgICAgICB9XHJcbiAgICAgICAgICB9KVxyXG4gICAgICAgICAgLmVtdWxhdGVUcmFuc2l0aW9uRW5kKE1vZGFsLlRSQU5TSVRJT05fRFVSQVRJT04pIDpcclxuICAgICAgICB0aGF0LiRlbGVtZW50LnRyaWdnZXIoJ2ZvY3VzJykudHJpZ2dlcihlKVxyXG4gICAgfSlcclxuICB9XHJcblxyXG4gIE1vZGFsLnByb3RvdHlwZS5oaWRlID0gZnVuY3Rpb24gKGUpIHtcclxuICAgIHZhciBtb2RhbCA9IHRoaXNcclxuICAgIHZhciBzaG93X3NlcXVlbmNlID0gdGhpcy5zaG93X3NlcXVlbmNlXHJcbiAgICBpZiAoZSkgZS5wcmV2ZW50RGVmYXVsdCgpXHJcblxyXG4gICAgZSA9ICQuRXZlbnQoJ2hpZGUud3BiYy5tb2RhbCcpXHJcblxyXG4gICAgdGhpcy4kZWxlbWVudC50cmlnZ2VyKGUpXHJcblxyXG4gICAgaWYgKCF0aGlzLmlzU2hvd24gfHwgZS5pc0RlZmF1bHRQcmV2ZW50ZWQoKSkgcmV0dXJuXHJcblxyXG4gICAgdGhpcy5pc1Nob3duID0gZmFsc2VcclxuXHJcbiAgICB0aGlzLmVzY2FwZSgpXHJcbiAgICB0aGlzLnJlc2l6ZSgpXHJcblxyXG4gICAgaWYgKGZvY3VzX293bmVyID09PSB0aGlzKSB7XHJcbiAgICAgICQoZG9jdW1lbnQpLm9mZignZm9jdXNpbi53cGJjLm1vZGFsJywgdGhpcy5mb2N1c19oYW5kbGVyKVxyXG4gICAgICBmb2N1c19vd25lciA9IG51bGxcclxuICAgIH1cclxuXHJcbiAgICB0aGlzLiRlbGVtZW50XHJcbiAgICAgIC5yZW1vdmVDbGFzcygnaW4nKVxyXG4gICAgICAub2ZmKCdjbGljay5kaXNtaXNzLndwYmMubW9kYWwnLCAnW2RhdGEtZGlzbWlzcz1cIm1vZGFsXCJdJywgdGhpcy5kaXNtaXNzX2hhbmRsZXIpXHJcbiAgICAgIC5vZmYoJ2NsaWNrLmRpc21pc3Mud3BiYy5tb2RhbCcsIHRoaXMuYmFja2Ryb3BfaGFuZGxlcilcclxuICAgICAgLm9mZignbW91c2V1cC5kaXNtaXNzLndwYmMubW9kYWwnLCB0aGlzLmRpYWxvZ19tb3VzZXVwX2hhbmRsZXIpXHJcblxyXG4gICAgdGhpcy4kZGlhbG9nLm9mZignbW91c2Vkb3duLmRpc21pc3Mud3BiYy5tb2RhbCcsIHRoaXMuZGlhbG9nX21vdXNlZG93bl9oYW5kbGVyKVxyXG5cclxuICAgICQuc3VwcG9ydC50cmFuc2l0aW9uICYmIHRoaXMuJGVsZW1lbnQuaGFzQ2xhc3MoJ2ZhZGUnKSA/XHJcbiAgICAgIHRoaXMuJGVsZW1lbnRcclxuICAgICAgICAub25lKCdic1RyYW5zaXRpb25FbmQnLCBmdW5jdGlvbiAoKSB7XHJcbiAgICAgICAgICBpZiAoIW1vZGFsLmlzU2hvd24gJiYgbW9kYWwuc2hvd19zZXF1ZW5jZSA9PT0gc2hvd19zZXF1ZW5jZSkgbW9kYWwuaGlkZU1vZGFsKClcclxuICAgICAgICB9KVxyXG4gICAgICAgIC5lbXVsYXRlVHJhbnNpdGlvbkVuZChNb2RhbC5UUkFOU0lUSU9OX0RVUkFUSU9OKSA6XHJcbiAgICAgIHRoaXMuaGlkZU1vZGFsKClcclxuICB9XHJcblxyXG4gIE1vZGFsLnByb3RvdHlwZS5lbmZvcmNlRm9jdXMgPSBmdW5jdGlvbiAoKSB7XHJcbiAgICAvLyBPbmx5IHRoZSBtb3N0IHJlY2VudGx5IG9wZW5lZCBtb2RhbCBzaG91bGQgcmVkaXJlY3QgZG9jdW1lbnQgZm9jdXMuXHJcbiAgICBpZiAoZm9jdXNfb3duZXIpICQoZG9jdW1lbnQpLm9mZignZm9jdXNpbi53cGJjLm1vZGFsJywgZm9jdXNfb3duZXIuZm9jdXNfaGFuZGxlcilcclxuICAgIGZvY3VzX293bmVyID0gdGhpc1xyXG4gICAgJChkb2N1bWVudCkub24oJ2ZvY3VzaW4ud3BiYy5tb2RhbCcsIHRoaXMuZm9jdXNfaGFuZGxlcilcclxuICB9XHJcblxyXG4gIE1vZGFsLnByb3RvdHlwZS5lc2NhcGUgPSBmdW5jdGlvbiAoKSB7XHJcbiAgICB0aGlzLiRlbGVtZW50Lm9mZigna2V5ZG93bi5kaXNtaXNzLndwYmMubW9kYWwnLCB0aGlzLmVzY2FwZV9oYW5kbGVyKVxyXG4gICAgaWYgKHRoaXMuaXNTaG93biAmJiB0aGlzLm9wdGlvbnMua2V5Ym9hcmQpIHtcclxuICAgICAgdGhpcy4kZWxlbWVudC5vbigna2V5ZG93bi5kaXNtaXNzLndwYmMubW9kYWwnLCB0aGlzLmVzY2FwZV9oYW5kbGVyKVxyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgTW9kYWwucHJvdG90eXBlLnJlc2l6ZSA9IGZ1bmN0aW9uICgpIHtcclxuICAgICQod2luZG93KS5vZmYoJ3Jlc2l6ZS53cGJjLm1vZGFsJywgdGhpcy5yZXNpemVfaGFuZGxlcilcclxuICAgIGlmICh0aGlzLmlzU2hvd24pIHtcclxuICAgICAgJCh3aW5kb3cpLm9uKCdyZXNpemUud3BiYy5tb2RhbCcsIHRoaXMucmVzaXplX2hhbmRsZXIpXHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBNb2RhbC5wcm90b3R5cGUuaGlkZU1vZGFsID0gZnVuY3Rpb24gKCkge1xyXG4gICAgdmFyIHRoYXQgPSB0aGlzXHJcbiAgICB2YXIgc2hvd19zZXF1ZW5jZSA9IHRoaXMuc2hvd19zZXF1ZW5jZVxyXG4gICAgdGhpcy4kZWxlbWVudC5oaWRlKCkuYXR0cignYXJpYS1oaWRkZW4nLCAndHJ1ZScpXHJcbiAgICB0aGlzLmJhY2tkcm9wKGZ1bmN0aW9uICgpIHtcclxuICAgICAgaWYgKHRoYXQuaXNTaG93biB8fCB0aGF0LnNob3dfc2VxdWVuY2UgIT09IHNob3dfc2VxdWVuY2UpIHJldHVyblxyXG5cclxuICAgICAgdGhhdC4kYm9keS5yZW1vdmVDbGFzcygnbW9kYWwtb3BlbicpXHJcbiAgICAgIHRoYXQucmVzZXRBZGp1c3RtZW50cygpXHJcbiAgICAgIHRoYXQucmVzZXRTY3JvbGxiYXIoKVxyXG4gICAgICB0aGF0Lm9yaWdpbmFsQm9keVBhZCA9IG51bGxcclxuXHJcbiAgICAgIHZhciAkZm9jdXNfcmV0dXJuX3RhcmdldCA9ICQodGhhdC5mb2N1c19yZXR1cm5fdGFyZ2V0KVxyXG4gICAgICB0aGF0LmZvY3VzX3JldHVybl90YXJnZXQgPSBudWxsXHJcbiAgICAgIGlmICghZm9jdXNfb3duZXIgJiYgJGZvY3VzX3JldHVybl90YXJnZXQuaXMoJzp2aXNpYmxlJykgJiYgISRmb2N1c19yZXR1cm5fdGFyZ2V0LmlzKCc6ZGlzYWJsZWQnKSkge1xyXG4gICAgICAgICRmb2N1c19yZXR1cm5fdGFyZ2V0LnRyaWdnZXIoJ2ZvY3VzJylcclxuICAgICAgfVxyXG5cclxuICAgICAgdGhhdC4kZWxlbWVudC50cmlnZ2VyKCdoaWRkZW4ud3BiYy5tb2RhbCcpXHJcbiAgICB9KVxyXG4gIH1cclxuXHJcbiAgTW9kYWwucHJvdG90eXBlLnJlbW92ZUJhY2tkcm9wID0gZnVuY3Rpb24gKCkge1xyXG4gICAgdGhpcy4kYmFja2Ryb3AgJiYgdGhpcy4kYmFja2Ryb3AucmVtb3ZlKClcclxuICAgIHRoaXMuJGJhY2tkcm9wID0gbnVsbFxyXG4gIH1cclxuXHJcbiAgTW9kYWwucHJvdG90eXBlLmJhY2tkcm9wID0gZnVuY3Rpb24gKGNhbGxiYWNrKSB7XHJcbiAgICB2YXIgdGhhdCA9IHRoaXNcclxuICAgIHZhciBhbmltYXRlID0gdGhpcy4kZWxlbWVudC5oYXNDbGFzcygnZmFkZScpID8gJ2ZhZGUnIDogJydcclxuXHJcbiAgICBpZiAodGhpcy5pc1Nob3duICYmIHRoaXMub3B0aW9ucy5iYWNrZHJvcCkge1xyXG4gICAgICB2YXIgZG9BbmltYXRlID0gJC5zdXBwb3J0LnRyYW5zaXRpb24gJiYgYW5pbWF0ZVxyXG5cclxuICAgICAgdGhpcy4kYmFja2Ryb3AgPSAkKGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpKVxyXG4gICAgICAgIC5hZGRDbGFzcygnbW9kYWwtYmFja2Ryb3AgJyArIGFuaW1hdGUpXHJcbiAgICAgICAgLmFwcGVuZFRvKHRoaXMuJGJvZHkpXHJcblxyXG4gICAgICB0aGlzLiRlbGVtZW50Lm9uKCdjbGljay5kaXNtaXNzLndwYmMubW9kYWwnLCB0aGlzLmJhY2tkcm9wX2hhbmRsZXIpXHJcblxyXG4gICAgICBpZiAoZG9BbmltYXRlKSB0aGlzLiRiYWNrZHJvcFswXS5vZmZzZXRXaWR0aCAvLyBmb3JjZSByZWZsb3dcclxuXHJcbiAgICAgIHRoaXMuJGJhY2tkcm9wLmFkZENsYXNzKCdpbicpXHJcblxyXG4gICAgICBpZiAoIWNhbGxiYWNrKSByZXR1cm5cclxuXHJcbiAgICAgIGRvQW5pbWF0ZSA/XHJcbiAgICAgICAgdGhpcy4kYmFja2Ryb3BcclxuICAgICAgICAgIC5vbmUoJ2JzVHJhbnNpdGlvbkVuZCcsIGNhbGxiYWNrKVxyXG4gICAgICAgICAgLmVtdWxhdGVUcmFuc2l0aW9uRW5kKE1vZGFsLkJBQ0tEUk9QX1RSQU5TSVRJT05fRFVSQVRJT04pIDpcclxuICAgICAgICBjYWxsYmFjaygpXHJcblxyXG4gICAgfSBlbHNlIGlmICghdGhpcy5pc1Nob3duICYmIHRoaXMuJGJhY2tkcm9wKSB7XHJcbiAgICAgIHZhciAkY2xvc2luZ19iYWNrZHJvcCA9IHRoaXMuJGJhY2tkcm9wLnJlbW92ZUNsYXNzKCdpbicpXHJcblxyXG4gICAgICB2YXIgY2FsbGJhY2tSZW1vdmUgPSBmdW5jdGlvbiAoKSB7XHJcbiAgICAgICAgaWYgKHRoYXQuJGJhY2tkcm9wICE9PSAkY2xvc2luZ19iYWNrZHJvcCkgcmV0dXJuXHJcblxyXG4gICAgICAgIHRoYXQucmVtb3ZlQmFja2Ryb3AoKVxyXG4gICAgICAgIGNhbGxiYWNrICYmIGNhbGxiYWNrKClcclxuICAgICAgfVxyXG4gICAgICAkLnN1cHBvcnQudHJhbnNpdGlvbiAmJiB0aGlzLiRlbGVtZW50Lmhhc0NsYXNzKCdmYWRlJykgP1xyXG4gICAgICAgICRjbG9zaW5nX2JhY2tkcm9wXHJcbiAgICAgICAgICAub25lKCdic1RyYW5zaXRpb25FbmQnLCBjYWxsYmFja1JlbW92ZSlcclxuICAgICAgICAgIC5lbXVsYXRlVHJhbnNpdGlvbkVuZChNb2RhbC5CQUNLRFJPUF9UUkFOU0lUSU9OX0RVUkFUSU9OKSA6XHJcbiAgICAgICAgY2FsbGJhY2tSZW1vdmUoKVxyXG5cclxuICAgIH0gZWxzZSBpZiAoY2FsbGJhY2spIHtcclxuICAgICAgY2FsbGJhY2soKVxyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgLy8gdGhlc2UgZm9sbG93aW5nIG1ldGhvZHMgYXJlIHVzZWQgdG8gaGFuZGxlIG92ZXJmbG93aW5nIG1vZGFsc1xyXG5cclxuICBNb2RhbC5wcm90b3R5cGUuaGFuZGxlVXBkYXRlID0gZnVuY3Rpb24gKCkge1xyXG4gICAgdGhpcy5hZGp1c3REaWFsb2coKVxyXG4gIH1cclxuXHJcbiAgTW9kYWwucHJvdG90eXBlLmFkanVzdERpYWxvZyA9IGZ1bmN0aW9uICgpIHtcclxuICAgIHZhciBtb2RhbElzT3ZlcmZsb3dpbmcgPSB0aGlzLiRlbGVtZW50WzBdLnNjcm9sbEhlaWdodCA+IGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5jbGllbnRIZWlnaHRcclxuXHJcbiAgICB0aGlzLiRlbGVtZW50LmNzcyh7XHJcbiAgICAgIHBhZGRpbmdMZWZ0OiAgIXRoaXMuYm9keUlzT3ZlcmZsb3dpbmcgJiYgbW9kYWxJc092ZXJmbG93aW5nID8gdGhpcy5zY3JvbGxiYXJXaWR0aCA6ICcnLFxyXG4gICAgICBwYWRkaW5nUmlnaHQ6IHRoaXMuYm9keUlzT3ZlcmZsb3dpbmcgJiYgIW1vZGFsSXNPdmVyZmxvd2luZyA/IHRoaXMuc2Nyb2xsYmFyV2lkdGggOiAnJ1xyXG4gICAgfSlcclxuICB9XHJcblxyXG4gIE1vZGFsLnByb3RvdHlwZS5yZXNldEFkanVzdG1lbnRzID0gZnVuY3Rpb24gKCkge1xyXG4gICAgdGhpcy4kZWxlbWVudC5jc3Moe1xyXG4gICAgICBwYWRkaW5nTGVmdDogJycsXHJcbiAgICAgIHBhZGRpbmdSaWdodDogJydcclxuICAgIH0pXHJcbiAgfVxyXG5cclxuICBNb2RhbC5wcm90b3R5cGUuY2hlY2tTY3JvbGxiYXIgPSBmdW5jdGlvbiAoKSB7XHJcbiAgICB2YXIgZnVsbFdpbmRvd1dpZHRoID0gd2luZG93LmlubmVyV2lkdGhcclxuICAgIGlmICghZnVsbFdpbmRvd1dpZHRoKSB7IC8vIHdvcmthcm91bmQgZm9yIG1pc3Npbmcgd2luZG93LmlubmVyV2lkdGggaW4gSUU4XHJcbiAgICAgIHZhciBkb2N1bWVudEVsZW1lbnRSZWN0ID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpXHJcbiAgICAgIGZ1bGxXaW5kb3dXaWR0aCA9IGRvY3VtZW50RWxlbWVudFJlY3QucmlnaHQgLSBNYXRoLmFicyhkb2N1bWVudEVsZW1lbnRSZWN0LmxlZnQpXHJcbiAgICB9XHJcbiAgICB0aGlzLmJvZHlJc092ZXJmbG93aW5nID0gZG9jdW1lbnQuYm9keS5jbGllbnRXaWR0aCA8IGZ1bGxXaW5kb3dXaWR0aFxyXG4gICAgdGhpcy5zY3JvbGxiYXJXaWR0aCA9IHRoaXMubWVhc3VyZVNjcm9sbGJhcigpXHJcbiAgfVxyXG5cclxuICBNb2RhbC5wcm90b3R5cGUuc2V0U2Nyb2xsYmFyID0gZnVuY3Rpb24gKCkge1xyXG4gICAgdmFyIGJvZHlQYWQgPSBwYXJzZUludCgodGhpcy4kYm9keS5jc3MoJ3BhZGRpbmctcmlnaHQnKSB8fCAwKSwgMTApXHJcbiAgICB0aGlzLm9yaWdpbmFsQm9keVBhZCA9IGRvY3VtZW50LmJvZHkuc3R5bGUucGFkZGluZ1JpZ2h0IHx8ICcnXHJcbiAgICBpZiAodGhpcy5ib2R5SXNPdmVyZmxvd2luZykgdGhpcy4kYm9keS5jc3MoJ3BhZGRpbmctcmlnaHQnLCBib2R5UGFkICsgdGhpcy5zY3JvbGxiYXJXaWR0aClcclxuICB9XHJcblxyXG4gIE1vZGFsLnByb3RvdHlwZS5yZXNldFNjcm9sbGJhciA9IGZ1bmN0aW9uICgpIHtcclxuICAgIHRoaXMuJGJvZHkuY3NzKCdwYWRkaW5nLXJpZ2h0JywgdGhpcy5vcmlnaW5hbEJvZHlQYWQpXHJcbiAgfVxyXG5cclxuICBNb2RhbC5wcm90b3R5cGUubWVhc3VyZVNjcm9sbGJhciA9IGZ1bmN0aW9uICgpIHsgLy8gdGh4IHdhbHNoXHJcbiAgICB2YXIgc2Nyb2xsRGl2ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2JylcclxuICAgIHNjcm9sbERpdi5jbGFzc05hbWUgPSAnbW9kYWwtc2Nyb2xsYmFyLW1lYXN1cmUnXHJcbiAgICB0aGlzLiRib2R5LmFwcGVuZChzY3JvbGxEaXYpXHJcbiAgICB2YXIgc2Nyb2xsYmFyV2lkdGggPSBzY3JvbGxEaXYub2Zmc2V0V2lkdGggLSBzY3JvbGxEaXYuY2xpZW50V2lkdGhcclxuICAgIHRoaXMuJGJvZHlbMF0ucmVtb3ZlQ2hpbGQoc2Nyb2xsRGl2KVxyXG4gICAgcmV0dXJuIHNjcm9sbGJhcldpZHRoXHJcbiAgfVxyXG5cclxuXHJcbiAgLy8gTU9EQUwgUExVR0lOIERFRklOSVRJT05cclxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PVxyXG5cclxuICBmdW5jdGlvbiBQbHVnaW4ob3B0aW9uLCBfcmVsYXRlZFRhcmdldCkge1xyXG4gICAgcmV0dXJuIHRoaXMuZWFjaChmdW5jdGlvbiAoKSB7XHJcbiAgICAgIHZhciAkdGhpcyAgID0gJCh0aGlzKVxyXG4gICAgICB2YXIgZGF0YSAgICA9ICR0aGlzLmRhdGEoJ3dwYmMubW9kYWwnKVxyXG4gICAgICB2YXIgb3B0aW9ucyA9ICQuZXh0ZW5kKHt9LCBNb2RhbC5ERUZBVUxUUywgJHRoaXMuZGF0YSgpLCB0eXBlb2Ygb3B0aW9uID09ICdvYmplY3QnICYmIG9wdGlvbilcclxuXHJcbiAgICAgIGlmICghZGF0YSkgJHRoaXMuZGF0YSgnd3BiYy5tb2RhbCcsIChkYXRhID0gbmV3IE1vZGFsKHRoaXMsIG9wdGlvbnMpKSlcclxuICAgICAgaWYgKHR5cGVvZiBvcHRpb24gPT0gJ3N0cmluZycpIGRhdGFbb3B0aW9uXShfcmVsYXRlZFRhcmdldClcclxuICAgICAgZWxzZSBpZiAob3B0aW9ucy5zaG93KSBkYXRhLnNob3coX3JlbGF0ZWRUYXJnZXQpXHJcbiAgICB9KVxyXG4gIH1cclxuXHJcbiAgdmFyIG9sZCA9ICQuZm4ud3BiY19teV9tb2RhbFxyXG5cclxuICAkLmZuLndwYmNfbXlfbW9kYWwgICAgICAgICAgICAgPSBQbHVnaW5cclxuICAkLmZuLndwYmNfbXlfbW9kYWwuQ29uc3RydWN0b3IgPSBNb2RhbFxyXG5cclxuXHJcbiAgLy8gTU9EQUwgTk8gQ09ORkxJQ1RcclxuICAvLyA9PT09PT09PT09PT09PT09PVxyXG5cclxuICAkLmZuLndwYmNfbXlfbW9kYWwubm9Db25mbGljdCA9IGZ1bmN0aW9uICgpIHtcclxuICAgICQuZm4ud3BiY19teV9tb2RhbCA9IG9sZFxyXG4gICAgcmV0dXJuIHRoaXNcclxuICB9XHJcblxyXG5cclxuICAvLyBNT0RBTCBEQVRBLUFQSVxyXG4gIC8vID09PT09PT09PT09PT09XHJcblxyXG4gICQoZG9jdW1lbnQpLm9uKCdjbGljay53cGJjLm1vZGFsLmRhdGEtYXBpJywgJ1tkYXRhLXRvZ2dsZT1cIndwYmNfbXlfbW9kYWxcIl0nLCBmdW5jdGlvbiAoZSkge1xyXG4gICAgdmFyICR0aGlzICAgPSAkKHRoaXMpXHJcbiAgICB2YXIgaHJlZiAgICA9ICR0aGlzLmF0dHIoJ2hyZWYnKVxyXG4gICAgdmFyICR0YXJnZXQgPSAkKCR0aGlzLmF0dHIoJ2RhdGEtdGFyZ2V0JykgfHwgKGhyZWYgJiYgaHJlZi5yZXBsYWNlKC8uKig/PSNbXlxcc10rJCkvLCAnJykpKSAvLyBzdHJpcCBmb3IgaWU3XHJcbiAgICB2YXIgbW9kYWwgICA9ICR0YXJnZXQuZGF0YSgnd3BiYy5tb2RhbCcpXHJcbiAgICB2YXIgb3B0aW9uICA9IG1vZGFsID8gJ3RvZ2dsZScgOiAkLmV4dGVuZCh7IHJlbW90ZTogIS8jLy50ZXN0KGhyZWYpICYmIGhyZWYgfSwgJHRhcmdldC5kYXRhKCksICR0aGlzLmRhdGEoKSlcclxuXHJcbiAgICBpZiAoJHRoaXMuaXMoJ2EnKSkgZS5wcmV2ZW50RGVmYXVsdCgpXHJcblxyXG4gICAgUGx1Z2luLmNhbGwoJHRhcmdldCwgb3B0aW9uLCB0aGlzKVxyXG4gIH0pXHJcblxyXG59KGpRdWVyeSk7XHJcblxyXG5cclxuK2Z1bmN0aW9uICgkKSB7XHJcbiAgJ3VzZSBzdHJpY3QnO1xyXG5cclxuICAvLyBEUk9QRE9XTiBDTEFTUyBERUZJTklUSU9OXHJcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PVxyXG5cclxuICB2YXIgYmFja2Ryb3AgPSAnLmRyb3Bkb3duLWJhY2tkcm9wJ1xyXG4gIHZhciB0b2dnbGUgICA9ICdbZGF0YS10b2dnbGU9XCJ3cGJjX2Ryb3Bkb3duXCJdJ1xyXG4gIHZhciBEcm9wZG93biA9IGZ1bmN0aW9uIChlbGVtZW50KSB7XHJcbiAgICAkKGVsZW1lbnQpLm9uKCdjbGljay53cGJjLmRyb3Bkb3duJywgdGhpcy50b2dnbGUpXHJcbiAgfVxyXG5cclxuICBEcm9wZG93bi5WRVJTSU9OID0gJzMuMy41J1xyXG5cclxuICBmdW5jdGlvbiBnZXRQYXJlbnQoJHRoaXMpIHtcclxuICAgIHZhciBzZWxlY3RvciA9ICR0aGlzLmF0dHIoJ2RhdGEtdGFyZ2V0JylcclxuXHJcbiAgICBpZiAoIXNlbGVjdG9yKSB7XHJcbiAgICAgIHNlbGVjdG9yID0gJHRoaXMuYXR0cignaHJlZicpXHJcbiAgICAgIHNlbGVjdG9yID0gc2VsZWN0b3IgJiYgLyNbQS1aYS16XS8udGVzdChzZWxlY3RvcikgJiYgc2VsZWN0b3IucmVwbGFjZSgvLiooPz0jW15cXHNdKiQpLywgJycpIC8vIHN0cmlwIGZvciBpZTdcclxuICAgIH1cclxuXHJcbiAgICB2YXIgJHBhcmVudCA9IHNlbGVjdG9yICYmICQoc2VsZWN0b3IpXHJcblxyXG4gICAgcmV0dXJuICRwYXJlbnQgJiYgJHBhcmVudC5sZW5ndGggPyAkcGFyZW50IDogJHRoaXMucGFyZW50KClcclxuICB9XHJcblxyXG4gIGZ1bmN0aW9uIGNsZWFyTWVudXMoZSkge1xyXG4gICAgaWYgKGUgJiYgZS53aGljaCA9PT0gMykgcmV0dXJuXHJcbiAgICAkKGJhY2tkcm9wKS5yZW1vdmUoKVxyXG4gICAgJCh0b2dnbGUpLmVhY2goZnVuY3Rpb24gKCkge1xyXG4gICAgICB2YXIgJHRoaXMgICAgICAgICA9ICQodGhpcylcclxuICAgICAgdmFyICRwYXJlbnQgICAgICAgPSBnZXRQYXJlbnQoJHRoaXMpXHJcbiAgICAgIHZhciByZWxhdGVkVGFyZ2V0ID0geyByZWxhdGVkVGFyZ2V0OiB0aGlzIH1cclxuXHJcbiAgICAgIGlmICghJHBhcmVudC5oYXNDbGFzcygnb3BlbicpKSByZXR1cm5cclxuXHJcbiAgICAgIGlmIChlICYmIGUudHlwZSA9PSAnY2xpY2snICYmIC9pbnB1dHx0ZXh0YXJlYS9pLnRlc3QoZS50YXJnZXQudGFnTmFtZSkgJiYgJC5jb250YWlucygkcGFyZW50WzBdLCBlLnRhcmdldCkpIHJldHVyblxyXG5cclxuICAgICAgJHBhcmVudC50cmlnZ2VyKGUgPSAkLkV2ZW50KCdoaWRlLndwYmMuZHJvcGRvd24nLCByZWxhdGVkVGFyZ2V0KSlcclxuXHJcbiAgICAgIGlmIChlLmlzRGVmYXVsdFByZXZlbnRlZCgpKSByZXR1cm5cclxuXHJcbiAgICAgICR0aGlzLmF0dHIoJ2FyaWEtZXhwYW5kZWQnLCAnZmFsc2UnKVxyXG4gICAgICAkcGFyZW50LnJlbW92ZUNsYXNzKCdvcGVuJykudHJpZ2dlcignaGlkZGVuLndwYmMuZHJvcGRvd24nLCByZWxhdGVkVGFyZ2V0KVxyXG4gICAgfSlcclxuICB9XHJcblxyXG4gIERyb3Bkb3duLnByb3RvdHlwZS50b2dnbGUgPSBmdW5jdGlvbiAoZSkge1xyXG4gICAgdmFyICR0aGlzID0gJCh0aGlzKVxyXG5cclxuICAgIGlmICgkdGhpcy5pcygnLmRpc2FibGVkLCA6ZGlzYWJsZWQnKSkgcmV0dXJuXHJcblxyXG4gICAgdmFyICRwYXJlbnQgID0gZ2V0UGFyZW50KCR0aGlzKVxyXG4gICAgdmFyIGlzQWN0aXZlID0gJHBhcmVudC5oYXNDbGFzcygnb3BlbicpXHJcblxyXG4gICAgY2xlYXJNZW51cygpXHJcblxyXG4gICAgaWYgKCFpc0FjdGl2ZSkge1xyXG4gICAgICBpZiAoJ29udG91Y2hzdGFydCcgaW4gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50ICYmICEkcGFyZW50LmNsb3Nlc3QoJy5uYXZiYXItbmF2JykubGVuZ3RoKSB7XHJcbiAgICAgICAgLy8gaWYgbW9iaWxlIHdlIHVzZSBhIGJhY2tkcm9wIGJlY2F1c2UgY2xpY2sgZXZlbnRzIGRvbid0IGRlbGVnYXRlXHJcbiAgICAgICAgJChkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKSlcclxuICAgICAgICAgIC5hZGRDbGFzcygnZHJvcGRvd24tYmFja2Ryb3AnKVxyXG4gICAgICAgICAgLmluc2VydEFmdGVyKCQodGhpcykpXHJcbiAgICAgICAgICAub24oJ2NsaWNrJywgY2xlYXJNZW51cylcclxuICAgICAgfVxyXG5cclxuICAgICAgdmFyIHJlbGF0ZWRUYXJnZXQgPSB7IHJlbGF0ZWRUYXJnZXQ6IHRoaXMgfVxyXG4gICAgICAkcGFyZW50LnRyaWdnZXIoZSA9ICQuRXZlbnQoJ3Nob3cud3BiYy5kcm9wZG93bicsIHJlbGF0ZWRUYXJnZXQpKVxyXG5cclxuICAgICAgaWYgKGUuaXNEZWZhdWx0UHJldmVudGVkKCkpIHJldHVyblxyXG5cclxuICAgICAgJHRoaXNcclxuICAgICAgICAudHJpZ2dlcignZm9jdXMnKVxyXG4gICAgICAgIC5hdHRyKCdhcmlhLWV4cGFuZGVkJywgJ3RydWUnKVxyXG5cclxuICAgICAgJHBhcmVudFxyXG4gICAgICAgIC50b2dnbGVDbGFzcygnb3BlbicpXHJcbiAgICAgICAgLnRyaWdnZXIoJ3Nob3duLndwYmMuZHJvcGRvd24nLCByZWxhdGVkVGFyZ2V0KVxyXG4gICAgfVxyXG5cclxuICAgIHJldHVybiBmYWxzZVxyXG4gIH1cclxuXHJcbiAgRHJvcGRvd24ucHJvdG90eXBlLmtleWRvd24gPSBmdW5jdGlvbiAoZSkge1xyXG4gICAgaWYgKCEvKDM4fDQwfDI3fDMyKS8udGVzdChlLndoaWNoKSB8fCAvaW5wdXR8dGV4dGFyZWEvaS50ZXN0KGUudGFyZ2V0LnRhZ05hbWUpKSByZXR1cm5cclxuXHJcbiAgICB2YXIgJHRoaXMgPSAkKHRoaXMpXHJcblxyXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpXHJcbiAgICBlLnN0b3BQcm9wYWdhdGlvbigpXHJcblxyXG4gICAgaWYgKCR0aGlzLmlzKCcuZGlzYWJsZWQsIDpkaXNhYmxlZCcpKSByZXR1cm5cclxuXHJcbiAgICB2YXIgJHBhcmVudCAgPSBnZXRQYXJlbnQoJHRoaXMpXHJcbiAgICB2YXIgaXNBY3RpdmUgPSAkcGFyZW50Lmhhc0NsYXNzKCdvcGVuJylcclxuXHJcbiAgICBpZiAoIWlzQWN0aXZlICYmIGUud2hpY2ggIT0gMjcgfHwgaXNBY3RpdmUgJiYgZS53aGljaCA9PSAyNykge1xyXG4gICAgICBpZiAoZS53aGljaCA9PSAyNykgJHBhcmVudC5maW5kKHRvZ2dsZSkudHJpZ2dlcignZm9jdXMnKVxyXG4gICAgICByZXR1cm4gJHRoaXMudHJpZ2dlcignY2xpY2snKVxyXG4gICAgfVxyXG5cclxuICAgIHZhciBkZXNjID0gJyBsaTpub3QoLmRpc2FibGVkKTp2aXNpYmxlIGEnXHJcbiAgICB2YXIgJGl0ZW1zID0gJHBhcmVudC5maW5kKCcuZHJvcGRvd24tbWVudScgKyBkZXNjICsgJywudWlfZHJvcGRvd25fbWVudScgKyBkZXNjKVxyXG5cclxuICAgIGlmICghJGl0ZW1zLmxlbmd0aCkgcmV0dXJuXHJcblxyXG4gICAgdmFyIGluZGV4ID0gJGl0ZW1zLmluZGV4KGUudGFyZ2V0KVxyXG5cclxuICAgIGlmIChlLndoaWNoID09IDM4ICYmIGluZGV4ID4gMCkgICAgICAgICAgICAgICAgIGluZGV4LS0gICAgICAgICAvLyB1cFxyXG4gICAgaWYgKGUud2hpY2ggPT0gNDAgJiYgaW5kZXggPCAkaXRlbXMubGVuZ3RoIC0gMSkgaW5kZXgrKyAgICAgICAgIC8vIGRvd25cclxuICAgIGlmICghfmluZGV4KSAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGluZGV4ID0gMFxyXG5cclxuICAgICRpdGVtcy5lcShpbmRleCkudHJpZ2dlcignZm9jdXMnKVxyXG4gIH1cclxuXHJcblxyXG4gIC8vIERST1BET1dOIFBMVUdJTiBERUZJTklUSU9OXHJcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT1cclxuXHJcbiAgZnVuY3Rpb24gUGx1Z2luKG9wdGlvbikge1xyXG4gICAgcmV0dXJuIHRoaXMuZWFjaChmdW5jdGlvbiAoKSB7XHJcbiAgICAgIHZhciAkdGhpcyA9ICQodGhpcylcclxuICAgICAgdmFyIGRhdGEgID0gJHRoaXMuZGF0YSgnd3BiYy5kcm9wZG93bicpXHJcblxyXG4gICAgICBpZiAoIWRhdGEpICR0aGlzLmRhdGEoJ3dwYmMuZHJvcGRvd24nLCAoZGF0YSA9IG5ldyBEcm9wZG93bih0aGlzKSkpXHJcbiAgICAgIGlmICh0eXBlb2Ygb3B0aW9uID09ICdzdHJpbmcnKSBkYXRhW29wdGlvbl0uY2FsbCgkdGhpcylcclxuICAgIH0pXHJcbiAgfVxyXG5cclxuICB2YXIgb2xkID0gJC5mbi53cGJjX2Ryb3Bkb3duXHJcblxyXG4gICQuZm4ud3BiY19kcm9wZG93biAgICAgICAgICAgICA9IFBsdWdpblxyXG4gICQuZm4ud3BiY19kcm9wZG93bi5Db25zdHJ1Y3RvciA9IERyb3Bkb3duXHJcblxyXG5cclxuICAvLyBEUk9QRE9XTiBOTyBDT05GTElDVFxyXG4gIC8vID09PT09PT09PT09PT09PT09PT09XHJcblxyXG4gICQuZm4ud3BiY19kcm9wZG93bi5ub0NvbmZsaWN0ID0gZnVuY3Rpb24gKCkge1xyXG4gICAgJC5mbi53cGJjX2Ryb3Bkb3duID0gb2xkXHJcbiAgICByZXR1cm4gdGhpc1xyXG4gIH1cclxuXHJcblxyXG4gIC8vIEFQUExZIFRPIFNUQU5EQVJEIERST1BET1dOIEVMRU1FTlRTXHJcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cclxuXHJcbiAgJChkb2N1bWVudClcclxuICAgIC5vbignY2xpY2sud3BiYy5kcm9wZG93bi5kYXRhLWFwaScsIGNsZWFyTWVudXMpXHJcbiAgICAub24oJ2NsaWNrLndwYmMuZHJvcGRvd24uZGF0YS1hcGknLCAnLmRyb3Bkb3duIGZvcm0nLCBmdW5jdGlvbiAoZSkgeyBlLnN0b3BQcm9wYWdhdGlvbigpIH0pXHJcbiAgICAub24oJ2NsaWNrLndwYmMuZHJvcGRvd24uZGF0YS1hcGknLCB0b2dnbGUsIERyb3Bkb3duLnByb3RvdHlwZS50b2dnbGUpXHJcbiAgICAub24oJ2tleWRvd24ud3BiYy5kcm9wZG93bi5kYXRhLWFwaScsIHRvZ2dsZSwgRHJvcGRvd24ucHJvdG90eXBlLmtleWRvd24pXHJcbiAgICAub24oJ2tleWRvd24ud3BiYy5kcm9wZG93bi5kYXRhLWFwaScsICcuZHJvcGRvd24tbWVudScsIERyb3Bkb3duLnByb3RvdHlwZS5rZXlkb3duKVxyXG4gICAgLm9uKCdrZXlkb3duLndwYmMuZHJvcGRvd24uZGF0YS1hcGknLCAnLnVpX2Ryb3Bkb3duX21lbnUnLCBEcm9wZG93bi5wcm90b3R5cGUua2V5ZG93bilcclxuXHJcbn0oalF1ZXJ5KTtcclxuIl0sIm1hcHBpbmdzIjoiOztBQUFBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsSUFBSSxPQUFPQSxNQUFNLEtBQUssV0FBVyxFQUFFO0VBQ2pDLE1BQU0sSUFBSUMsS0FBSyxDQUFDLHlDQUF5QyxDQUFDO0FBQzVEO0FBQ0EsQ0FBQyxVQUFVQyxDQUFDLEVBQUU7RUFDWixZQUFZOztFQUNaLElBQUlDLE9BQU8sR0FBR0QsQ0FBQyxDQUFDRSxFQUFFLENBQUNDLE1BQU0sQ0FBQ0MsS0FBSyxDQUFDLEdBQUcsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFDQSxLQUFLLENBQUMsR0FBRyxDQUFDO0VBQ2xELElBQUtILE9BQU8sQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDLElBQUlBLE9BQU8sQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDLElBQU1BLE9BQU8sQ0FBQyxDQUFDLENBQUMsSUFBSSxDQUFDLElBQUlBLE9BQU8sQ0FBQyxDQUFDLENBQUMsSUFBSSxDQUFDLElBQUlBLE9BQU8sQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFFLEVBQUU7SUFDaEcsTUFBTSxJQUFJRixLQUFLLENBQUMsaUVBQWlFLENBQUM7RUFDcEY7QUFDRixDQUFDLENBQUNELE1BQU0sQ0FBQzs7QUFFVDtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTs7QUFHQSxDQUFDLFVBQVVFLENBQUMsRUFBRTtFQUNaLFlBQVk7O0VBRVo7RUFDQTtFQUVBLElBQUlLLFdBQVcsR0FBRyxJQUFJO0VBRXRCLElBQUlDLEtBQUssR0FBRyxTQUFBQSxDQUFVQyxPQUFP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
