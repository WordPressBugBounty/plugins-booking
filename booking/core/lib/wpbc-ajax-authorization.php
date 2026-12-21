<?php
/**
 * Authorization for booking administration AJAX operations.
 *
 * @package Booking Calendar
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * End a denied request without disclosing which booking or owner failed.
 *
 * @return void Terminates AJAX processing with HTTP 403.
 */
function wpbc_ajax_deny_booking_request() {
	wp_die( '', '', array( 'response' => 403 ) );
}

/**
 * Check the configured page permission and the active MultiUser context.
 *
 * @param string $option Server-selected Booking Calendar role option.
 * @return bool Whether the authenticated account can use this page.
 */
function wpbc_ajax_can_access_booking_page( $option ) {
	if ( ! get_current_user_id() ) {
		return false;
	}

	if ( class_exists( 'wpdev_bk_multiuser' ) ) {
		// During AJAX get_bk_option() can still be in the public calendar's user context.
		// Resolve the same per-user override as the menu without changing that context.
		$owner_id = wpbc_get_current_user_id();
		if ( ! $owner_id || true !== apply_bk_filter( 'multiuser_is_current_user_active', false ) ) {
			return false;
		}
		$role = true === apply_bk_filter( 'is_user_super_admin', $owner_id ) ? false : get_user_option( $option, $owner_id );
		if ( false === $role ) {
			$role = get_option( $option, 'editor' );
		}
	} else {
		$role = get_bk_option( $option, 'editor' );
	}

	return in_array( $role, array( 'administrator', 'editor', 'author', 'contributor', 'subscriber' ), true )
		&& wpbc_is_current_user_have_this_role( $role );
}

/**
 * Parse a complete selection without dropping bad members or accepting partial numbers.
 *
 * @param mixed $selection Legacy delimited IDs or a Booking Listing array of IDs.
 * @return int[] Unique positive IDs in selection order, or an empty array on error.
 */
function wpbc_ajax_parse_booking_ids( $selection ) {
	$ids = array();
	foreach ( is_array( $selection ) ? $selection : array( $selection ) as $item ) {
		if ( ! is_string( $item ) && ! is_int( $item ) ) {
			return array();
		}
		foreach ( preg_split( '/[|,;]/', (string) $item ) as $part ) {
			$id = (int) $part;
			if ( $id <= 0 || (string) $id !== $part ) {
				return array();
			}
			$ids[ $id ] = $id;
		}
	}
	return array_values( $ids );
}

/**
 * Check the whole selection on this site, including trashed rows for restore/delete.
 * MultiUser owners must own both the main resource and every date allocation.
 * A simulated account uses its own scope, even when the real actor is a super admin.
 *
 * @param int[] $ids Unique booking IDs returned by wpbc_ajax_parse_booking_ids().
 * @return bool False for an empty, incomplete, foreign or unreadable selection.
 */
function wpbc_ajax_booking_selection_is_accessible( $ids ) {
	global $wpdb;

	if ( empty( $ids ) ) {
		return false;
	}

	$placeholders = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
	$args         = $ids;
	$sql          = "SELECT b.booking_id FROM {$wpdb->prefix}booking AS b WHERE b.booking_id IN ($placeholders)";

	if ( class_exists( 'wpdev_bk_multiuser' ) ) {
		$owner_id = wpbc_get_current_user_id();
		if ( ! $owner_id ) {
			return false;
		}
		if ( true !== apply_bk_filter( 'is_user_super_admin', $owner_id ) ) {
			// A missing or foreign child must reject the booking, even if other dates are owned.
			$sql   .= " AND EXISTS (SELECT 1 FROM {$wpdb->prefix}bookingtypes AS r
				WHERE r.booking_type_id = b.booking_type AND r.users = %d)
				AND NOT EXISTS (SELECT 1 FROM {$wpdb->prefix}bookingdates AS d
					LEFT JOIN {$wpdb->prefix}bookingtypes AS child ON child.booking_type_id = d.type_id
					WHERE d.booking_id = b.booking_id AND d.type_id <> 0
					AND (child.users IS NULL OR child.users <> %d))";
			$args[] = $owner_id;
			$args[] = $owner_id;
		}
	}

	// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Fixed SQL fragments and one placeholder per ID. Check current ownership without caching.
	$found = $wpdb->get_col( $wpdb->prepare( $sql, $args ) );
	return '' === $wpdb->last_error && is_array( $found ) && count( $found ) === count( $ids );
}

/**
 * Authorize a booking mutation after the caller has verified its route nonce.
 *
 * @param mixed  $selection Complete raw booking ID selection.
 * @param string $action    Server-selected Booking Listing action.
 * @return int[] Authorized IDs. Denied requests terminate before any mutation.
 */
function wpbc_ajax_authorize_booking_selection( $selection, $action ) {
	if ( ! wpbc_ajax_can_access_booking_page( 'booking_user_role_booking' ) || ! wpbc_is_user_can( $action, wpbc_get_current_user_id() ) ) {
		wpbc_ajax_deny_booking_request();
	}

	$ids = wpbc_ajax_parse_booking_ids( $selection );
	if ( ! wpbc_ajax_booking_selection_is_accessible( $ids ) ) {
		wpbc_ajax_deny_booking_request();
	}
	return $ids;
}

/**
 * Validate legacy POST nonces without emitting the general nonce helper's HTML.
 *
 * @param string $action Server-selected nonce action.
 * @return bool Whether this session supplied the required nonce.
 */
function wpbc_ajax_has_booking_nonce( $action ) {
	$nonce = isset( $_POST['wpbc_nonce'] ) && is_string( $_POST['wpbc_nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['wpbc_nonce'] ) ) : '';
	return '' !== $nonce && false !== wp_verify_nonce( $nonce, $action );
}

/**
 * Validate a legacy switch without treating absent or malformed input as zero.
 *
 * @param string $key POST key for a binary setting.
 * @return string '0' or '1'. Invalid requests terminate with HTTP 403.
 */
function wpbc_ajax_booking_switch( $key ) {
	if ( ! isset( $_POST[ $key ] ) || ! in_array( $_POST[ $key ], array( '0', '1', 0, 1 ), true ) ) {
		wpbc_ajax_deny_booking_request();
	}
	return (string) $_POST[ $key ];
}

/**
 * Authorize legacy booking changes before initializing the MultiUser environment.
 *
 * @param string $action Server-selected Booking Listing action.
 * @return int[] Authorized booking IDs. Invalid requests terminate with HTTP 403.
 */
function wpbc_ajax_require_booking_action( $action ) {
	if ( ! wpbc_ajax_has_booking_nonce( 'wpbc_ajax_admin_nonce' ) || ! isset( $_POST['booking_id'] ) || ! is_string( $_POST['booking_id'] ) ) {
		wpbc_ajax_deny_booking_request();
	}

	$ids = wpbc_ajax_authorize_booking_selection( wp_unslash( $_POST['booking_id'] ), $action );
	make_bk_action( 'check_multiuser_params_for_client_side_by_user_id', wpbc_get_current_user_id() );
	return $ids;
}

/**
 * Resolve a personal preference target from the authenticated WordPress session.
 *
 * @return int Real account ID. Missing, malformed and foreign IDs terminate with HTTP 403.
 */
function wpbc_ajax_require_preference_owner() {
	$user_id = get_current_user_id();
	if ( ! $user_id || ! current_user_can( 'read' ) || ! isset( $_POST['user_id'] ) || ! in_array( $_POST['user_id'], array( $user_id, (string) $user_id ), true ) ) {
		wpbc_ajax_deny_booking_request();
	}
	return $user_id;
}

/**
 * Validate the existing decoded Add Booking calendar preference payload.
 * Keep numeric strings, explicit zeroes and blank optional dimensions intact.
 *
 * @param string $payload Decoded ampersand-separated name/value pairs.
 * @return array<string,string> Valid settings, or an empty array for an invalid payload.
 */
function wpbc_ajax_parse_calendar_preferences( $payload ) {
	$patterns = array(
		'calendar_months_count'        => '/^(?:[1-9]|1[0-2])$/D',
		'calendar_months_num_in_1_row' => '/^(?:[0-9]|1[0-2])$/D',
		'calendar_width'               => '/^[0-9]*$/D',
		'calendar_cell_height'         => '/^[0-9]*$/D',
		'calendar_widthunits'          => '/^(?:px|percent)$/D',
		'calendar_cell_heightunits'    => '/^(?:px|percent)$/D',
	);
	$settings = array();
	foreach ( explode( '&', $payload ) as $pair ) {
		$parts = explode( '=', $pair, 2 );
		$key   = $parts[0];
		if ( ! isset( $patterns[ $key ], $parts[1] ) || isset( $settings[ $key ] ) || ! preg_match( $patterns[ $key ], $parts[1] ) ) {
			return array();
		}
		$settings[ $key ] = $parts[1];
	}
	return $settings;
}
