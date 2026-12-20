<?php
/**
 * Welcome Page Class
 * Shows a feature overview for the new version (major).
 * Adapted from code in EDD (Copyright (c) 2012, Pippin Williamson) and WP.
 * @version     2.0.0
 */

// Exit if accessed directly.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once WPBC_PLUGIN_DIR . '/core/class/welcome_current.php';

class WPBC_Welcome {

	/**
	 * WordPress hook suffix for the native What's New page.
	 *
	 * @var string
	 */
	private $page_hook = '';

	/**
	 * Whether a version-specific What's New section has already been rendered.
	 *
	 * Sections are rendered from newest to oldest. Tracking the first rendered
	 * section lets the newest release start expanded even when an edition omits
	 * a newer release before it reaches the shared renderer.
	 *
	 * @var bool
	 */
	private $has_rendered_version_section = false;

	/**
	 * Minimum capability required to open the What's New page.
	 *
	 * The value is resolved from the configured Settings role so the two pages
	 * retain the same WordPress access boundary.
	 *
	 * @var string
	 */
	public $minimum_capability = 'read';

	/**
	 * Path to images.
	 * @var string
	 */
	public $asset_path = ( true ) ? 'https://wpbookingcalendar.com/assets/' : 'http://beta/assets/';

	/**
	 * Constructor
	 */
	public function __construct() {
		$this->minimum_capability = $this->get_settings_capability();

		add_action( 'admin_menu', array( $this, 'admin_menus' ), 20 );
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue_page_assets' ) );

		add_action( 'admin_init', array( $this, 'welcome' ) );
	}

	/**
	 * Enqueue the icon font used by the native What's New disclosure controls.
	 *
	 * This page is registered outside the standard WPBC admin-page controller,
	 * so it does not trigger the shared Booking Calendar CSS loader. Scope the
	 * existing bundled Material Icons stylesheet to this page instead of loading
	 * the complete administration asset bundle.
	 *
	 * @param string $hook_suffix Current WordPress administration page hook.
	 * @return void
	 */
	public function enqueue_page_assets( $hook_suffix ) {
		if ( empty( $this->page_hook ) || $this->page_hook !== $hook_suffix ) {
			return;
		}

		wp_enqueue_style(
			'wpbc-material-design-icons',
			wpbc_plugin_url( '/vendors/_custom/material-design-icons/material-design-icons.css' ),
			array(),
			WP_BK_VERSION_NUM
		);
	}

	/**
	 * Resolve the capability used by the native Settings menu.
	 *
	 * Settings converts the configured minimum role through the canonical
	 * WPBC_Admin_Menus role map. Reusing that map prevents the What's New page
	 * from drifting to a broader or narrower role after an administrator changes
	 * the Booking Calendar permissions setting.
	 *
	 * @return string WordPress capability required to access Settings and What's New.
	 */
	private function get_settings_capability() {
		$minimum_role = get_bk_option( 'booking_user_role_settings' );

		if (
			is_string( $minimum_role )
			&& class_exists( 'WPBC_Admin_Menus' )
			&& isset( WPBC_Admin_Menus::$capability[ $minimum_role ] )
		) {
			return WPBC_Admin_Menus::$capability[ $minimum_role ];
		}

		return 'read';
	}

	/**
	 * Supply the browser title before WordPress renders the relocated page.
	 *
	 * @return void
	 */
	public function wpbc_define_page_title_about() {    // FixIn: 9.6.2.12.
		global $title;
		if ( ! isset( $title ) ) {
			$title = __( 'Welcome to Booking Calendar', 'booking' );
		}
	}

	public function show_separator() {
		echo '<div class="clear" style="height:1px;border-bottom:1px solid #DFDFDF;"></div>';
	}

	public function show_header( $text = '', $header_type = 'h3', $style = '' ) {
		echo '<', esc_attr( $header_type );
		if ( ! empty( $style ) ) {
			echo " style='" . esc_attr( $style ) . "'";
		}
		echo '>';
		echo wp_kses_post( wpbc_replace_to_strong_symbols( $text ) );
		echo '</', esc_attr( $header_type ), '>';
	}

	public function show_col_section( $sections_array = array() ) {

		$columns_num = count( $sections_array );

		if ( isset( $sections_array['h3'] ) ) {
			$columns_num --;
		}
		if ( isset( $sections_array['h2'] ) ) {
			$columns_num --;
		}
		?>
		<div class="changelog"><?php

			if ( isset( $sections_array['h3'] ) ) {
				echo "<h3>" . wp_kses_post( wpbc_replace_to_strong_symbols( $sections_array['h3'] ) ) . "</h3>";
				unset( $sections_array['h3'] );
			}
			if ( isset( $sections_array['h2'] ) ) {
				echo "<h2>" . wp_kses_post( wpbc_replace_to_strong_symbols( $sections_array['h2'] ) ) . "</h2>";
				unset( $sections_array['h2'] );
			}

			?>
			<div class="feature-section <?php
			if ( $columns_num == 2 ) {
				echo ' two-col';
			}
			if ( $columns_num == 3 ) {
				echo ' three-col';
			} ?>">
				<?php
				foreach ( $sections_array as $section_key => $section ) {
					$col_num = ( $section_key + 1 );
					if ( $columns_num == $col_num ) {
						$is_last_feature = ' last-feature ';
					} else {
						$is_last_feature = '';
					}

					// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
					echo "<div class='col col-{$col_num}{$is_last_feature}'>";

					if ( isset( $section['header'] ) ) {
						echo "<h4>" . wp_kses_post( wpbc_replace_to_strong_symbols( $section['header'] ) ) . "</h4>";
					}
					if ( isset( $section['h4'] ) ) {
						echo "<h4>" . wp_kses_post( wpbc_replace_to_strong_symbols( $section['h4'] ) ) . "</h4>";
					}
					if ( isset( $section['h3'] ) ) {
						echo "<h3>" . wp_kses_post( wpbc_replace_to_strong_symbols( $section['h3'] ) ) . "</h3>";
					}
					if ( isset( $section['h2'] ) ) {
						echo "<h2>" . wp_kses_post( wpbc_replace_to_strong_symbols( $section['h2'] ) ) . "</h2>";
					}
					if ( isset( $section['text'] ) ) {
						echo wp_kses_post( wpbc_replace_to_strong_symbols( $section['text'] ) );
					}
					if ( isset( $section['img'] ) ) {

						$is_full_link = strpos( $section['img'], 'http' );
						if ( false === $is_full_link ) {
							// phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage
							echo '<img src="' . esc_url( $this->asset_path . $section['img'] ) . '" ';
						} else {
							// phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage
							echo '<img src="' . esc_url( $section['img'] ) . '" ';
						}
						if ( isset( $section['img_style'] ) ) {
							echo ' style="' . esc_attr( $section['img_style'] ) . '" ';
						}
						echo ' class="wpbc-section-image" />';
					}

					echo "</div>";
				}
				?>
			</div>
		</div>
		<?php
	}

	public function get_img( $img, $img_style = '' ) {

		$is_full_link = strpos( $img, 'http' );
		if ( false === $is_full_link ) {
			// phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage
			$img_result = '<img src="' . esc_url( $this->asset_path . $img ) . '" ';
		} else {
			// phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage
			$img_result = '<img src="' . esc_url( $img ) . '" ';
		}

		if ( ! empty( $img_style ) ) {
			$img_result .= ' style="' . esc_attr( $img_style ) . '" ';
		}
		$img_result .= ' class="wpbc-section-image" />';

		return $img_result;
	}

	// -----------------------------------------------------------------------------------------------------------------
	// Menu
	/**
	 * Register What's New below the native Booking Calendar parent menu.
	 *
	 * Booking Modes performs final authorized ordering later in the admin-menu
	 * lifecycle. Registering the real controller here keeps direct access,
	 * screen hooks, and WordPress capability enforcement native.
	 *
	 * @return void
	 */
	public function admin_menus() {
		$page_hook = add_submenu_page(
			'wpbc',
			__( 'Welcome to Booking Calendar', 'booking' ),
			__( 'What\'s New', 'booking' ),
			$this->minimum_capability,
			'wpbc-about',
			array( $this, 'content_whats_new' )
		);

		if ( false !== $page_hook ) {
			$this->page_hook = $page_hook;
			add_action( 'load-' . $page_hook, array( $this, 'wpbc_define_page_title_about' ) );
		}
	}

	// Title
	public function title_section() {

		list( $display_version ) = explode( '-', WPDEV_BK_VERSION );
		//$display_version = WP_BK_VERSION_NUM;
		?>
		<h1><?php echo wp_kses_post( sprintf( 'Welcome to Booking Calendar %s', $display_version ) ); ?></h1>
		<div class="about-text"><?php
			echo ( 'Booking Calendar is ready to receive and manage bookings from your visitors!' );
			?></div>

		<?php return; ?>
        <h2 class="nav-tab-wrapper">
        <?php
        $is_about_tab_active = $is_about_premium_tab_active = $is_getting_started_tab_active = '';
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended, WordPress.Security.NonceVerification.Missing
        if ( ( isset( $_GET[ 'page' ] ) ) && ( $_GET[ 'page' ] == 'wpbc-about' ) )
            $is_about_tab_active = ' nav-tab-active ';
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended, WordPress.Security.NonceVerification.Missing
        if ( ( isset( $_GET[ 'page' ] ) ) && ( $_GET[ 'page' ] == 'wpbc-about-premium' ) )
            $is_about_premium_tab_active = ' nav-tab-active ';
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended, WordPress.Security.NonceVerification.Missing
        if ( ( isset( $_GET[ 'page' ] ) ) && ( $_GET[ 'page' ] == 'wpbc-getting-started' ) )
            $is_getting_started_tab_active = ' nav-tab-active ';
        ?>
            <a class="nav-tab<?php echo esc_attr( $is_about_tab_active ); ?>" href="<?php echo esc_url( admin_url( add_query_arg( array(
            'page' => 'wpbc-about' ), 'admin.php' ) ) ); ?>">
                    <?php echo( "What's New" ); ?>
                <a class="nav-tab<?php echo esc_attr( $is_getting_started_tab_active ); ?>" href="https://wpbookingcalendar.com/faq/#using">
        <?php echo( "Get Started" ); ?>
                </a><a class="nav-tab<?php echo esc_attr( $is_about_premium_tab_active ); ?>" href="https://wpbookingcalendar.com/features/">
        <?php echo( "Get even more functionality" ); // echo( "Even more Premium Features" ); ?>
                </a>
        </h2>                
        <?php
    }

	/**
	 * Maintenance section
	 */
	public function maintence_section() {

		if ( ! ( ( defined( 'WP_BK_MINOR_UPDATE' ) ) && ( WP_BK_MINOR_UPDATE ) ) ) {
			return;
		}

		list( $display_version ) = explode( '-', WPDEV_BK_VERSION );
		?>
		<div class="notice-info notice" style="margin: 50px 0;">
			<p>
				<strong><?php echo( "Maintenance Release" ); ?></strong> | <strong><?php echo wp_kses_post( sprintf( 'Version %s', $display_version ) ); ?></strong>
			</p>
			<p>
				<?php
				echo wp_kses_post( sprintf( 'For more information, see %sthe release notes%s', '<a class="button button-secondary" href="https://wpbookingcalendar.com/changelog/" target="_blank">', '</a>' ) ); ?>
			</p>
		</div><?php
	}

    // Start
    public function welcome() {

        $booking_activation_process = get_bk_option( 'booking_activation_process' );
        if ( $booking_activation_process == 'On' )
            return;

		if ( function_exists( 'wp_doing_ajax' ) && wp_doing_ajax() ) {
			return;
		}
		if ( ! current_user_can( $this->minimum_capability ) ) {
			return;
		}

		$legacy_redirect = get_transient( '_booking_activation_redirect' );
		$redirect_intent = class_exists( 'WPBC_Setup_Wizard_First_Install_State' )
			? get_transient( WPBC_Setup_Wizard_First_Install_State::ACTIVATION_INTENT_TRANSIENT )
			: false;
		$is_whats_new_intent = class_exists( 'WPBC_Setup_Wizard_First_Install_State' )
			&& WPBC_Setup_Wizard_First_Install_State::is_whats_new_redirect_intent( $redirect_intent );

		// A genuine first-install intent belongs exclusively to the earlier Setup Wizard redirect handler.
		if (
			class_exists( 'WPBC_Setup_Wizard_First_Install_State' )
			&& WPBC_Setup_Wizard_First_Install_State::is_first_install_redirect_intent( $redirect_intent )
		) {
			return;
		}

		// Bail if neither the released boolean nor a current structured intent is set.
		if ( ! $legacy_redirect && ! $is_whats_new_intent ) { // $.
			return;
		}
		if (
			$is_whats_new_intent
			&& ! WPBC_Setup_Wizard_First_Install_State::is_redirect_intent_for_current_user( $redirect_intent )
		) {
			return;
		}

        // Delete the redirect transient
        delete_transient( '_booking_activation_redirect' );
		if ( class_exists( 'WPBC_Setup_Wizard_First_Install_State' ) ) {
			delete_transient( WPBC_Setup_Wizard_First_Install_State::ACTIVATION_INTENT_TRANSIENT );
		}

		// Bail for environments where automatic activation navigation is disabled.
		$is_redirect_restricted = class_exists( 'WPBC_Setup_Wizard_First_Install_State' )
			? WPBC_Setup_Wizard_First_Install_State::is_automatic_onboarding_restricted()
			: (
				wpbc_is_this_demo()
				|| ( defined( 'WPBC_IS_PLAYGROUND' ) && true === WPBC_IS_PLAYGROUND )
				|| is_network_admin()
				// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only activation context detection.
				|| isset( $_GET['activate-multi'] )
				|| defined( 'IFRAME_REQUEST' )
			);
		if ( $is_redirect_restricted ) {
			return;
		}

        // Set mark,  that  we already redirected to About screen               //FixIn: 5.4.5
        $redirect_for_version = get_bk_option( 'booking_activation_redirect_for_version' );
        if ( $redirect_for_version == WP_BK_VERSION_NUM )
            return;
        else
            update_bk_option( 'booking_activation_redirect_for_version', WP_BK_VERSION_NUM );
        
        wp_safe_redirect( admin_url( 'admin.php?page=wpbc-about' ) );
        exit;
    }


    // CONTENT /////////////////////////////////////////////////////////////////

	public function show_go_links() {
		?>
		<div style="display: flex;flex-flow: row wrap;justify-content: center;gap: 2em;margin: 3em 0 1em;">
			<a class="button button-primary"
			   href="<?php
			   echo esc_url( wpbc_get_bookings_url() . '&tab=vm_booking_listing' ); ?>"
			   style="font-size: 20px;padding: 0 1em;height: 44px;line-height: 40px;"><?php
				esc_html_e( 'Go to Booking Admin Panel', 'booking' ); ?></a>
			<?php
			$wpbc_starter_pages = function_exists( 'wpbc_get_published_activation_booking_pages' ) ? wpbc_get_published_activation_booking_pages() : array();
			if ( ! empty( $wpbc_starter_pages ) ) {
				foreach ( $wpbc_starter_pages as $wpbc_starter_page ) {
					?>
					<a class="button button-secondary"
					   style="font-size: 20px;padding: 0 1em;height: 44px;line-height: 40px;"
					   href="<?php
					   echo esc_url( $wpbc_starter_page['url'] ); ?>"
					><?php
						echo esc_html( $wpbc_starter_page['button_title'] ); ?></a>
					<?php
				}
			} else {
				$wp_post_booking_absolute = false;
				if ( ! empty( $wp_post_booking_absolute ) ) {
				?>
				<a class="button button-secondary"
				   style="font-size: 20px;padding: 0 1em;height: 44px;line-height: 40px;"
				   href="<?php
				   echo esc_url( $wp_post_booking_absolute ); ?>"
				><?php
					esc_html_e( 'Go to page with booking form', 'booking' ); ?></a>
			<?php
				}
			} ?>
		</div>
		<?php
	}

	public function content_whats_new() {

		echo '<div class="wpbc-welcome-page">';

		 $this->title_section();

		// $this->show_go_links();

		$this->maintence_section();

		$this->section_9_8_css();

		wpbc_welcome_section_12_1( $this );
		wpbc_welcome_section_12_0_2( $this );
		wpbc_welcome_section_12_0( $this );
		wpbc_welcome_section_11_9( $this );
		wpbc_welcome_section_11_8_1( $this );
		wpbc_welcome_section_11_8( $this );
		wpbc_welcome_section_11_7( $this );
		wpbc_welcome_section_11_6( $this );
		wpbc_welcome_section_11_5( $this );
		wpbc_welcome_section_11_4( $this );
		wpbc_welcome_section_11_3( $this );
		wpbc_welcome_section_11_2( $this );
		wpbc_welcome_section_11_1( $this );
		wpbc_welcome_section_11_0( $this );
		wpbc_welcome_section_10_15( $this );
		wpbc_welcome_section_10_14( $this );
		wpbc_welcome_section_10_13( $this );

		$this->show_go_links();

		echo '<div';
	}


	/**
	 * Start one version-specific What's New section.
	 *
	 * Collapsible releases use the browser's native disclosure control so its
	 * expanded state, keyboard behavior, and assistive-technology semantics stay
	 * synchronized without an inline JavaScript handler.
	 *
	 * @param array $section_param_arr {
	 *     Version-section configuration.
	 *
	 *     @type string $version_num Release version displayed in the heading.
	 *     @type bool   $show_expand Whether the release uses a disclosure control.
	 * }
	 * @return void
	 */
	function expand_section_start( $section_param_arr ) {

		$version_num          = (string) $section_param_arr['version_num'];
		$show_expand         = ! empty( $section_param_arr['show_expand'] );
		$is_default_expanded = $show_expand && ! $this->has_rendered_version_section;

		$this->has_rendered_version_section = true;

		?>
		<div class="clear wpbc_version_update__separator"></div><?php

		if ( $show_expand ) {
			?>
			<details class="wpbc_version_update"<?php if ( $is_default_expanded ) { ?> open<?php } ?>>
				<summary class="wpbc_expand_section_link">
					<span class="wpbc_expand_section_link__icon wpbc_expand_section_link__icon--expand wpbc_icn_expand_more" aria-hidden="true"></span>
					<span class="wpbc_expand_section_link__icon wpbc_expand_section_link__icon--collapse wpbc_icn_expand_less" aria-hidden="true"></span>
					<span class="wpbc_expand_section_link__label wpbc_expand_section_link__label--expand"><?php esc_html_e( 'Show changes in version', 'booking' ); ?></span>
					<span class="wpbc_expand_section_link__label wpbc_expand_section_link__label--collapse"><?php esc_html_e( 'Hide changes in version', 'booking' ); ?></span>
					<span class="wpbc_version_update__version"><?php echo esc_html( $version_num ); ?></span>
				</summary>
				<div class="wpbc_version_update__content">
			<?php
		}

		?>
		<h2 class="wpbc_version_update__heading">
			<?php esc_html_e( 'What\'s New in Booking Calendar', 'booking' ); ?>
			<span class="wpbc_version_update__heading_version"><?php echo esc_html( $version_num ); ?></span>
		</h2>
		<?php
	}


	/**
	 * Close one version-specific What's New section.
	 *
	 * @param array $section_param_arr Version-section configuration passed to
	 *                                 expand_section_start().
	 * @return void
	 */
	function expand_section_end( $section_param_arr ) {
		if ( ! empty( $section_param_arr['show_expand'] ) ) {
			?></div></details><?php
		}
	}


		function section_img_url( $relative_path_to_img ) {

			return esc_url( $this->asset_path . $relative_path_to_img );
		}


		function section_9_8_css(){

			?><style type="text/css">
				.wpbc-welcome-page {
					position: relative;
					margin: 25px 40px 0 20px;
					max-width: 1050px;
					font-size: 15px;
					clear: both;
				}
				.wpbc_version_update__separator {
					margin-top: 10px;
				}
				.wpbc_expand_section_link {
					display: flex;
					align-items: center;
					gap: 8px;
					margin: 0;
					padding: 18px 10px;
					border-radius: 8px;
					color: #2271b1;
					font-size: 16px;
					font-weight: 600;
					line-height: 1.5;
					cursor: pointer;
					list-style: none;
					transition: background-color 0.15s ease, color 0.15s ease;
				}
				.wpbc_expand_section_link::-webkit-details-marker {
					display: none;
				}
				.wpbc_expand_section_link::marker {
					content: '';
				}
				.wpbc_expand_section_link:hover {
					background: #fafafa;
					color: #135e96;
				}
				.wpbc_expand_section_link:focus-visible {
					outline: 2px solid #2271b1;
					outline-offset: 1px;
					box-shadow: 0 0 0 1px #fff;
				}
				.wpbc_version_update[open] > .wpbc_expand_section_link {
					background: #f0f6fc;
					color: #135e96;
				}
				.wpbc_expand_section_link__icon {
					flex: 0 0 auto;
					width: 24px;
					text-align: center;
				}
				.wpbc_expand_section_link__icon::before {
					font-size: 22px;
					vertical-align: -0.25em;
				}
				.wpbc_expand_section_link__icon--collapse,
				.wpbc_expand_section_link__label--collapse,
				.wpbc_version_update[open] > .wpbc_expand_section_link .wpbc_expand_section_link__icon--expand,
				.wpbc_version_update[open] > .wpbc_expand_section_link .wpbc_expand_section_link__label--expand {
					display: none;
				}
				.wpbc_version_update[open] > .wpbc_expand_section_link .wpbc_expand_section_link__icon--collapse,
				.wpbc_version_update[open] > .wpbc_expand_section_link .wpbc_expand_section_link__label--collapse {
					display: inline-block;
				}
				.wpbc_version_update__version,
				.wpbc_version_update__heading_version {
					font-family: Consolas, Monaco, monospace;
				}
				.wpbc_version_update__version {
					margin-inline-start: 2px;
					padding: 1px 8px;
					border: 1px solid #c3c4c7;
					border-radius: 12px;
					background: #fff;
					color: #1d2327;
					font-size: 0.9em;
					line-height: 1.5;
				}
				.wpbc_version_update__content {
					padding: 4px 10px 0;
				}
				.wpbc_version_update__heading {
					font-size: 1.45em;
					text-align: left;
				}
				.wpbc_version_update__heading_version {
					padding-inline-start: 10px;
					font-size: 1.2em;
					font-weight: 600;
				}
				.wpbc-welcome-page p {
					font-size: 16px;
				}
				.wpbc_wn_container{
					margin: 24px auto;
					overflow: hidden;
				}
				.wpbc_wn_section{
					display: flex;
					flex-flow: row wrap;
					justify-content: space-between;
					align-content: flex-start;
					align-items: flex-start;
					font-size: 1.05em;
					line-height: 2rem;
					margin: 1em 0;
				}
				.wpbc_wn_col{
					flex: 1 1 50%;
					padding: 1.5em 2em;
					box-sizing: border-box;
				}
				@media screen and (max-width: 782px) {
					.wpbc_wn_col{
					 flex: 1 1 100%;
					}
				}
				.wpbc_wn_separator{
					flex: 1 1 100%;
				}
				.wpbc_wn_col * {
					 margin: 0;
					line-height: 2.2em;
				}
				.wpbc_wn_section > h2,
				.wpbc_wn_section > h3{
					margin: 0 0  0.25em;
					font-size: 2em;
					line-height: 2.16em;
					font-weight: 600;
					flex: 1 1 100%;
					text-align: center;
					padding:0 1.5em;
				}
				.wpbc_wn_section h3 {
					font-size: 1.25em;
					text-align: left;
					margin: 0.25em 0 0.5em;
				}
				.wpbc_wn_section img{
					border-radius: 2px;
					box-shadow: none;
					width: 99%;
					margin: 0.5em 0 auto;
					padding: 3px;
					background: #fff;
					border: 1px solid #ccc;
				}
				.wpbc_wn_container .wpbc_hr_dots {
					height: 1px;
					border:none;
					border-bottom: 0.5rem dotted #a9a9a9;
					width: 3rem;
					margin:0  auto;
					clear: both:;
					display: block;
					position: relative;
				}
			</style>
			<?php
		}
}

$wpbc_welcome = new WPBC_Welcome();
