<?php
/**
 * Reviewed parent relationship changes for Booking Resources.
 *
 * @package Booking Calendar
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Validate and persist changes to the two-level resource hierarchy. */
final class WPBC_Catalog_Booking_Resource_Relationship_Service {

	/** @var WPBC_Catalog_Booking_Resources_Repository Resource relationships and booking counts. */
	private $repository;

	/**
	 * @param WPBC_Catalog_Booking_Resources_Repository $repository Current-site Resource repository.
	 */
	public function __construct( $repository ) {
		$this->repository = $repository;
	}

	/**
	 * Build a read-only structural plan after inline field validation.
	 *
	 * @param array $changes Parent changes keyed by authorized source ID. Each has before, after, owner and parent labels.
	 * @return array|WP_Error Server-side plan containing the snapshot, booking counts, and capacity summary.
	 */
	public function build_plan( $changes ) {
		if ( ! class_exists( 'wpdev_bk_biz_l' ) || ! current_user_can( wpbc_catalog_booking_resources_get_manage_capability() ) ) {
			return new WP_Error( 'wpbc_catalog_inline_hierarchy_forbidden', __( 'You are not allowed to change Booking Resource relationships.', 'booking' ) );
		}
		$source_ids   = array_keys( $changes );
		$resource_ids = array_values( array_unique( array_filter( array_merge( $source_ids, wp_list_pluck( $changes, 'before' ), wp_list_pluck( $changes, 'after' ) ) ) ) );
		$rows         = $this->repository->get_relationship_rows( $resource_ids );
		if ( is_wp_error( $rows ) ) {
			return $rows;
		}
		$children = array();
		foreach ( $rows as $id => $row ) {
			if ( $row['parent'] ) {
				$children[ $row['parent'] ][ $id ] = $row['owner'];
			}
		}
		$capacity = array();
		foreach ( $changes as $id => $change ) {
			if ( ! isset( $rows[ $id ] ) || $rows[ $id ]['parent'] !== $change['before'] || $rows[ $id ]['owner'] !== $change['owner'] ) {
				return new WP_Error( 'wpbc_catalog_inline_review_stale', __( 'The resource relationship changed. Review the current hierarchy and try again.', 'booking' ) );
			}
			if ( ! empty( $children[ $id ] ) ) {
				return new WP_Error( 'wpbc_catalog_inline_hierarchy_invalid', __( 'Move or detach the child resources before assigning their parent to another resource.', 'booking' ) );
			}
			foreach ( array( 'before' => -1, 'after' => 1 ) as $direction => $delta ) {
				$root_id = $change[ $direction ];
				if ( ! $root_id ) {
					continue;
				}
				if ( isset( $changes[ $root_id ] ) ) {
					return new WP_Error( 'wpbc_catalog_inline_hierarchy_invalid', __( 'A resource whose parent changes in this review cannot also serve as a parent in the same review.', 'booking' ) );
				}
				if ( ! isset( $rows[ $root_id ] ) || 0 !== $rows[ $root_id ]['parent'] || $rows[ $root_id ]['owner'] !== $change['owner'] ) {
					return new WP_Error( 'wpbc_catalog_inline_hierarchy_invalid', __( 'The selected parent must be an available top-level resource with the same owner.', 'booking' ) );
				}
				$units = isset( $children[ $root_id ] ) ? $children[ $root_id ] : array();
				if ( array_diff( $units, array( $change['owner'] ) ) ) {
					return new WP_Error( 'wpbc_catalog_inline_hierarchy_invalid', __( 'This resource group contains units outside the current ownership scope. Its relationships cannot be changed here.', 'booking' ) );
				}
				if ( ! isset( $capacity[ $root_id ] ) ) {
					$total = 1 + count( $units );
					$capacity[ $root_id ] = array( 'label' => $change[ $direction . '_label' ], 'before' => $total, 'after' => $total );
				}
				$capacity[ $root_id ]['after'] += $delta;
			}
		}
		$bookings = $this->repository->get_upcoming_relationship_bookings( $source_ids );
		if ( is_wp_error( $bookings ) ) {
			return $bookings;
		}

		return array(
			'changes'      => $changes,
			'resource_ids' => $resource_ids,
			'rows'         => $rows,
			'capacity'     => $capacity,
			'bookings'     => $bookings,
		);
	}

	/**
	 * Persist a verified relationship plan. The repository compares and locks the
	 * reviewed rows immediately before updating the canonical parent columns.
	 *
	 * @param array $plan The rebuilt plan verified by the inline review token.
	 * @return true|WP_Error Success or a safe error.
	 */
	public function apply( $plan ) {
		$fresh_plan = $this->build_plan( $plan['changes'] );
		if ( $fresh_plan !== $plan ) {
			return new WP_Error( 'wpbc_catalog_inline_review_stale', __( 'The resource hierarchy or booking impact changed. Review the inline changes again.', 'booking' ) );
		}

		return $this->repository->save_parent_relationships( $plan['changes'], $plan['resource_ids'], $plan['rows'] );
	}
}
