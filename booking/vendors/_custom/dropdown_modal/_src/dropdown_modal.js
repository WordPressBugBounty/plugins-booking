/*!
 * Generated using the Bootstrap Customizer (http://getbootstrap.com/customize/?id=f4b4c9cb85df757ca08c)
 * Config saved to config.json and https://gist.github.com/f4b4c9cb85df757ca08c
 */
if (typeof jQuery === 'undefined') {
  throw new Error('Bootstrap\'s JavaScript requires jQuery')
}
+function ($) {
  'use strict';
  var version = $.fn.jquery.split(' ')[0].split('.')
  if ((version[0] < 2 && version[1] < 9) || (version[0] == 1 && version[1] == 9 && version[2] < 1)) {
    throw new Error('Bootstrap\'s JavaScript requires jQuery version 1.9.1 or higher')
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

  var focus_owner = null

  var Modal = function (element, options) {
    var modal = this

    this.options             = options
    this.$body               = $(document.body)
    this.$element            = $(element)
    this.$dialog             = this.$element.find('.modal-dialog')
    this.$backdrop           = null
    this.isShown             = null
    this.originalBodyPad     = null
    this.scrollbarWidth      = 0
    this.ignoreBackdropClick = false
    this.show_sequence       = 0
    this.focus_return_target  = null

    this.dismiss_handler = function (e) {
      modal.hide(e)
    }

    this.focus_handler = function (e) {
      if (modal.$element[0] !== e.target && !modal.$element.has(e.target).length) {
        modal.$element.trigger('focus')
      }
    }

    this.escape_handler = function (e) {
      if (e.key === 'Escape' || e.which === 27) modal.hide()
    }

    this.resize_handler = function (e) {
      modal.handleUpdate(e)
    }

    this.backdrop_handler = function (e) {
      if (modal.ignoreBackdropClick) {
        modal.ignoreBackdropClick = false
        return
      }
      if (e.target !== e.currentTarget) return
      if (modal.options.backdrop === 'static') modal.$element[0].focus()
      else modal.hide()
    }

    this.dialog_mouseup_handler = function (e) {
      if ($(e.target).is(modal.$element)) modal.ignoreBackdropClick = true
    }

    this.dialog_mousedown_handler = function () {
      modal.$element
        .off('mouseup.dismiss.wpbc.modal', modal.dialog_mouseup_handler)
        .one('mouseup.dismiss.wpbc.modal', modal.dialog_mouseup_handler)
    }

    if (this.options.remote) {
      this.$element
        .find('.modal-content')
        .load(this.options.remote, function () {
          modal.$element.trigger('loaded.wpbc.modal')
        })
    }
  }

  Modal.VERSION  = '3.3.5'

  Modal.TRANSITION_DURATION = 300
  Modal.BACKDROP_TRANSITION_DURATION = 150

  Modal.DEFAULTS = {
    backdrop: true,
    keyboard: true,
    show: true,
    enforceFocus: true
  }

  Modal.prototype.toggle = function (_relatedTarget) {
    return this.isShown ? this.hide() : this.show(_relatedTarget)
  }

  /**
   * Show the dialog and remember its opener for the completed close.
   * @param {HTMLElement} [_relatedTarget] Visible control that should regain focus.
   * @returns {void}
   */
  Modal.prototype.show = function (_relatedTarget) {
    var that = this
    var e    = $.Event('show.wpbc.modal', { relatedTarget: _relatedTarget })

    this.$element.trigger(e)

    if (this.isShown || e.isDefaultPrevented()) return

    var show_sequence = ++this.show_sequence
    this.isShown = true
    this.ignoreBackdropClick = false
    this.focus_return_target = _relatedTarget

    // A reopen can supersede the previous modal and backdrop transitions.
    if (this.originalBodyPad !== null) this.resetScrollbar()
    if (this.$backdrop) this.removeBackdrop()

    this.checkScrollbar()
    this.setScrollbar()
    this.$body.addClass('modal-open')

    this.escape()
    this.resize()

    this.$element.on('click.dismiss.wpbc.modal', '[data-dismiss="modal"]', this.dismiss_handler)
    this.$dialog.on('mousedown.dismiss.wpbc.modal', this.dialog_mousedown_handler)

    this.backdrop(function () {
      if (!that.isShown || that.show_sequence !== show_sequence) return

      var transition = $.support.transition && that.$element.hasClass('fade')

      if (!that.$element.parent().length) {
        that.$element.appendTo(that.$body) // don't move modals dom position
      }

      that.$element
        .removeAttr('aria-hidden')
        .show()
        .scrollTop(0)

      that.adjustDialog()

      if (transition) {
        that.$element[0].offsetWidth // force reflow
      }

      that.$element.addClass('in')

		if ( that.options.enforceFocus !== false ) {
			that.enforceFocus();
		}

      var e = $.Event('shown.wpbc.modal', { relatedTarget: _relatedTarget })

      transition ?
        that.$dialog // wait for modal to slide in
          .one('bsTransitionEnd', function () {
            if (that.isShown && that.show_sequence === show_sequence) {
              that.$element.trigger('focus').trigger(e)
            }
          })
          .emulateTransitionEnd(Modal.TRANSITION_DURATION) :
        that.$element.trigger('focus').trigger(e)
    })
  }

  Modal.prototype.hide = function (e) {
    var modal = this
    var show_sequence = this.show_sequence
    if (e) e.preventDefault()

    e = $.Event('hide.wpbc.modal')

    this.$element.trigger(e)

    if (!this.isShown || e.isDefaultPrevented()) return

    this.isShown = false

    this.escape()
    this.resize()

    if (focus_owner === this) {
      $(document).off('focusin.wpbc.modal', this.focus_handler)
      focus_owner = null
    }

    this.$element
      .removeClass('in')
      .off('click.dismiss.wpbc.modal', '[data-dismiss="modal"]', this.dismiss_handler)
      .off('click.dismiss.wpbc.modal', this.backdrop_handler)
      .off('mouseup.dismiss.wpbc.modal', this.dialog_mouseup_handler)

    this.$dialog.off('mousedown.dismiss.wpbc.modal', this.dialog_mousedown_handler)

    $.support.transition && this.$element.hasClass('fade') ?
      this.$element
        .one('bsTransitionEnd', function () {
          if (!modal.isShown && modal.show_sequence === show_sequence) modal.hideModal()
        })
        .emulateTransitionEnd(Modal.TRANSITION_DURATION) :
      this.hideModal()
  }

  Modal.prototype.enforceFocus = function () {
    // Only the most recently opened modal should redirect document focus.
    if (focus_owner) $(document).off('focusin.wpbc.modal', focus_owner.focus_handler)
    focus_owner = this
    $(document).on('focusin.wpbc.modal', this.focus_handler)
  }

  Modal.prototype.escape = function () {
    this.$element.off('keydown.dismiss.wpbc.modal', this.escape_handler)
    if (this.isShown && this.options.keyboard) {
      this.$element.on('keydown.dismiss.wpbc.modal', this.escape_handler)
    }
  }

  Modal.prototype.resize = function () {
    $(window).off('resize.wpbc.modal', this.resize_handler)
    if (this.isShown) {
      $(window).on('resize.wpbc.modal', this.resize_handler)
    }
  }

  Modal.prototype.hideModal = function () {
    var that = this
    var show_sequence = this.show_sequence
    this.$element.hide().attr('aria-hidden', 'true')
    this.backdrop(function () {
      if (that.isShown || that.show_sequence !== show_sequence) return

      that.$body.removeClass('modal-open')
      that.resetAdjustments()
      that.resetScrollbar()
      that.originalBodyPad = null

      var $focus_return_target = $(that.focus_return_target)
      that.focus_return_target = null
      if (!focus_owner && $focus_return_target.is(':visible') && !$focus_return_target.is(':disabled')) {
        $focus_return_target.trigger('focus')
      }

      that.$element.trigger('hidden.wpbc.modal')
    })
  }

  Modal.prototype.removeBackdrop = function () {
    this.$backdrop && this.$backdrop.remove()
    this.$backdrop = null
  }

  Modal.prototype.backdrop = function (callback) {
    var that = this
    var animate = this.$element.hasClass('fade') ? 'fade' : ''

    if (this.isShown && this.options.backdrop) {
      var doAnimate = $.support.transition && animate

      this.$backdrop = $(document.createElement('div'))
        .addClass('modal-backdrop ' + animate)
        .appendTo(this.$body)

      this.$element.on('click.dismiss.wpbc.modal', this.backdrop_handler)

      if (doAnimate) this.$backdrop[0].offsetWidth // force reflow

      this.$backdrop.addClass('in')

      if (!callback) return

      doAnimate ?
        this.$backdrop
          .one('bsTransitionEnd', callback)
          .emulateTransitionEnd(Modal.BACKDROP_TRANSITION_DURATION) :
        callback()

    } else if (!this.isShown && this.$backdrop) {
      var $closing_backdrop = this.$backdrop.removeClass('in')

      var callbackRemove = function () {
        if (that.$backdrop !== $closing_backdrop) return

        that.removeBackdrop()
        callback && callback()
      }
      $.support.transition && this.$element.hasClass('fade') ?
        $closing_backdrop
          .one('bsTransitionEnd', callbackRemove)
          .emulateTransitionEnd(Modal.BACKDROP_TRANSITION_DURATION) :
        callbackRemove()

    } else if (callback) {
      callback()
    }
  }

  // these following methods are used to handle overflowing modals

  Modal.prototype.handleUpdate = function () {
    this.adjustDialog()
  }

  Modal.prototype.adjustDialog = function () {
    var modalIsOverflowing = this.$element[0].scrollHeight > document.documentElement.clientHeight

    this.$element.css({
      paddingLeft:  !this.bodyIsOverflowing && modalIsOverflowing ? this.scrollbarWidth : '',
      paddingRight: this.bodyIsOverflowing && !modalIsOverflowing ? this.scrollbarWidth : ''
    })
  }

  Modal.prototype.resetAdjustments = function () {
    this.$element.css({
      paddingLeft: '',
      paddingRight: ''
    })
  }

  Modal.prototype.checkScrollbar = function () {
    var fullWindowWidth = window.innerWidth
    if (!fullWindowWidth) { // workaround for missing window.innerWidth in IE8
      var documentElementRect = document.documentElement.getBoundingClientRect()
      fullWindowWidth = documentElementRect.right - Math.abs(documentElementRect.left)
    }
    this.bodyIsOverflowing = document.body.clientWidth < fullWindowWidth
    this.scrollbarWidth = this.measureScrollbar()
  }

  Modal.prototype.setScrollbar = function () {
    var bodyPad = parseInt((this.$body.css('padding-right') || 0), 10)
    this.originalBodyPad = document.body.style.paddingRight || ''
    if (this.bodyIsOverflowing) this.$body.css('padding-right', bodyPad + this.scrollbarWidth)
  }

  Modal.prototype.resetScrollbar = function () {
    this.$body.css('padding-right', this.originalBodyPad)
  }

  Modal.prototype.measureScrollbar = function () { // thx walsh
    var scrollDiv = document.createElement('div')
    scrollDiv.className = 'modal-scrollbar-measure'
    this.$body.append(scrollDiv)
    var scrollbarWidth = scrollDiv.offsetWidth - scrollDiv.clientWidth
    this.$body[0].removeChild(scrollDiv)
    return scrollbarWidth
  }


  // MODAL PLUGIN DEFINITION
  // =======================

  function Plugin(option, _relatedTarget) {
    return this.each(function () {
      var $this   = $(this)
      var data    = $this.data('wpbc.modal')
      var options = $.extend({}, Modal.DEFAULTS, $this.data(), typeof option == 'object' && option)

      if (!data) $this.data('wpbc.modal', (data = new Modal(this, options)))
      if (typeof option == 'string') data[option](_relatedTarget)
      else if (options.show) data.show(_relatedTarget)
    })
  }

  var old = $.fn.wpbc_my_modal

  $.fn.wpbc_my_modal             = Plugin
  $.fn.wpbc_my_modal.Constructor = Modal


  // MODAL NO CONFLICT
  // =================

  $.fn.wpbc_my_modal.noConflict = function () {
    $.fn.wpbc_my_modal = old
    return this
  }


  // MODAL DATA-API
  // ==============

  $(document).on('click.wpbc.modal.data-api', '[data-toggle="wpbc_my_modal"]', function (e) {
    var $this   = $(this)
    var href    = $this.attr('href')
    var $target = $($this.attr('data-target') || (href && href.replace(/.*(?=#[^\s]+$)/, ''))) // strip for ie7
    var modal   = $target.data('wpbc.modal')
    var option  = modal ? 'toggle' : $.extend({ remote: !/#/.test(href) && href }, $target.data(), $this.data())

    if ($this.is('a')) e.preventDefault()

    Plugin.call($target, option, this)
  })

}(jQuery);


+function ($) {
  'use strict';

  // DROPDOWN CLASS DEFINITION
  // =========================

  var backdrop = '.dropdown-backdrop'
  var toggle   = '[data-toggle="wpbc_dropdown"]'
  var Dropdown = function (element) {
    $(element).on('click.wpbc.dropdown', this.toggle)
  }

  Dropdown.VERSION = '3.3.5'

  function getParent($this) {
    var selector = $this.attr('data-target')

    if (!selector) {
      selector = $this.attr('href')
      selector = selector && /#[A-Za-z]/.test(selector) && selector.replace(/.*(?=#[^\s]*$)/, '') // strip for ie7
    }

    var $parent = selector && $(selector)

    return $parent && $parent.length ? $parent : $this.parent()
  }

  function clearMenus(e) {
    if (e && e.which === 3) return
    $(backdrop).remove()
    $(toggle).each(function () {
      var $this         = $(this)
      var $parent       = getParent($this)
      var relatedTarget = { relatedTarget: this }

      if (!$parent.hasClass('open')) return

      if (e && e.type == 'click' && /input|textarea/i.test(e.target.tagName) && $.contains($parent[0], e.target)) return

      $parent.trigger(e = $.Event('hide.wpbc.dropdown', relatedTarget))

      if (e.isDefaultPrevented()) return

      $this.attr('aria-expanded', 'false')
      $parent.removeClass('open').trigger('hidden.wpbc.dropdown', relatedTarget)
    })
  }

  Dropdown.prototype.toggle = function (e) {
    var $this = $(this)

    if ($this.is('.disabled, :disabled')) return

    var $parent  = getParent($this)
    var isActive = $parent.hasClass('open')

    clearMenus()

    if (!isActive) {
      if ('ontouchstart' in document.documentElement && !$parent.closest('.navbar-nav').length) {
        // if mobile we use a backdrop because click events don't delegate
        $(document.createElement('div'))
          .addClass('dropdown-backdrop')
          .insertAfter($(this))
          .on('click', clearMenus)
      }

      var relatedTarget = { relatedTarget: this }
      $parent.trigger(e = $.Event('show.wpbc.dropdown', relatedTarget))

      if (e.isDefaultPrevented()) return

      $this
        .trigger('focus')
        .attr('aria-expanded', 'true')

      $parent
        .toggleClass('open')
        .trigger('shown.wpbc.dropdown', relatedTarget)
    }

    return false
  }

  Dropdown.prototype.keydown = function (e) {
    if (!/(38|40|27|32)/.test(e.which) || /input|textarea/i.test(e.target.tagName)) return

    var $this = $(this)

    e.preventDefault()
    e.stopPropagation()

    if ($this.is('.disabled, :disabled')) return

    var $parent  = getParent($this)
    var isActive = $parent.hasClass('open')

    if (!isActive && e.which != 27 || isActive && e.which == 27) {
      if (e.which == 27) $parent.find(toggle).trigger('focus')
      return $this.trigger('click')
    }

    var desc = ' li:not(.disabled):visible a'
    var $items = $parent.find('.dropdown-menu' + desc + ',.ui_dropdown_menu' + desc)

    if (!$items.length) return

    var index = $items.index(e.target)

    if (e.which == 38 && index > 0)                 index--         // up
    if (e.which == 40 && index < $items.length - 1) index++         // down
    if (!~index)                                    index = 0

    $items.eq(index).trigger('focus')
  }


  // DROPDOWN PLUGIN DEFINITION
  // ==========================

  function Plugin(option) {
    return this.each(function () {
      var $this = $(this)
      var data  = $this.data('wpbc.dropdown')

      if (!data) $this.data('wpbc.dropdown', (data = new Dropdown(this)))
      if (typeof option == 'string') data[option].call($this)
    })
  }

  var old = $.fn.wpbc_dropdown

  $.fn.wpbc_dropdown             = Plugin
  $.fn.wpbc_dropdown.Constructor = Dropdown


  // DROPDOWN NO CONFLICT
  // ====================

  $.fn.wpbc_dropdown.noConflict = function () {
    $.fn.wpbc_dropdown = old
    return this
  }


  // APPLY TO STANDARD DROPDOWN ELEMENTS
  // ===================================

  $(document)
    .on('click.wpbc.dropdown.data-api', clearMenus)
    .on('click.wpbc.dropdown.data-api', '.dropdown form', function (e) { e.stopPropagation() })
    .on('click.wpbc.dropdown.data-api', toggle, Dropdown.prototype.toggle)
    .on('keydown.wpbc.dropdown.data-api', toggle, Dropdown.prototype.keydown)
    .on('keydown.wpbc.dropdown.data-api', '.dropdown-menu', Dropdown.prototype.keydown)
    .on('keydown.wpbc.dropdown.data-api', '.ui_dropdown_menu', Dropdown.prototype.keydown)

}(jQuery);
