<?php

// Exit if accessed directly
if ( !defined( 'ABSPATH' ) ) exit;

/**
 * Present the 12.1 calendar designs and the Stripe options available in this edition.
 *
 * @param WPBC_Welcome $obj Welcome-page renderer and image loader.
 * @return void Outputs one release section.
 */
function wpbc_welcome_section_12_1( $obj ) {
	$section_parameters = array( 'version_num' => '12.1', 'show_expand' => true );
	$has_deposits       = class_exists( 'wpdev_bk_biz_m' );
	$is_business        = class_exists( 'wpdev_bk_biz_s' ) || $has_deposits;
 // $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	$obj->expand_section_start( $section_parameters );
	?>
	<div class="wpbc_wn_container">
		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.1/wp_booking_calendar__calendar_skins.png' ) ); ?>"
					width="1600" height="900" loading="lazy"
					alt="<?php echo esc_attr( 'January 27–30 selected in Arrival with round ends and in Weave with a rectangular outline' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 30%;margin: 0;padding: 0;">
				<h2><?php echo esc_html( '47 New Calendar Skins' ); ?></h2>
				<p><?php echo esc_html( 'See how the same four dates look in two of the new designs. Arrival circles the first and last dates. Weave outlines the whole selection and uses diagonal stripes to mark booked days.' ); ?></p>
				<p><?php echo esc_html( 'New installations start with Veil. All 18 Arrival palettes, including Bluebell, use Arrival Duo shading to distinguish approved and pending bookings.' ); ?></p>
				<p><?php echo esc_html( 'Preview the designs in Settings → Appearance / Theme → Calendar Skin. Updating keeps your current skin. You can still choose older designs under Legacy Calendar Skins.' ); ?></p>
			</div>
		</div>

		<?php if ( $is_business ) { ?>
			<div class="wpbc_wn_section" style="gap: 10px 32px;">
				<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0;padding: 0;">
					<img
						src="<?php echo esc_attr( $obj->section_img_url( '12.1/wp_booking_calendar__changeover_times.png' ) ); ?>"
						width="1600" height="900" loading="lazy"
						alt="<?php echo esc_attr( 'Arrival Duo shows check-out by 10 am on January 4 and check-in from 2 pm on January 7' ); ?>"
						style="margin:10px 0;width:98%;height:auto;"
					/>
				</div>
				<div class="wpbc_wn_col" style="flex: 1 1 30%;margin: 0;padding: 0;">
					<h2><?php echo esc_html( 'Show Guests When They Can Arrive or Leave' ); ?></h2>
					<p><?php echo esc_html( 'When two stays share a date, Arrival and its variants show the available check-in or check-out time right below the day.' ); ?></p>
					<p><?php echo esc_html( 'In this example, January 4–7 is already booked. A guest booking the night before can check out by 10 am on January 4. The next guest can check in from 2 pm on January 7.' ); ?></p>
					<p><?php echo esc_html( 'To show these times, enable changeover days in Business Small or higher and choose an Arrival skin such as Arrival Duo.' ); ?></p>
				</div>
			</div>
		<?php } ?>

		<?php if ( $is_business && function_exists( 'wpbc_stripe_v3_matches_payment_choice' ) ) { ?>
			<div class="wpbc_wn_section" style="gap: 10px 32px;">
				<?php if ( $has_deposits ) { ?>
					<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0;padding: 0;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '12.1/wp_booking_calendar__stripe_deposit_and_total.png' ) ); ?>"
							width="1600" height="900" loading="lazy"
							alt="<?php echo esc_attr( 'Stripe payment options for a $100 booking. Pay $100 in full or pay a $25 deposit with $75 remaining.' ); ?>"
							style="margin:10px 0;width:98%;height:auto;"
						/>
					</div>
				<?php } ?>
				<div class="wpbc_wn_col" style="flex: 1 1 30%;margin: 0;padding: 0;">
					<h2><?php echo esc_html( $has_deposits ? 'Pay a Deposit or the Full Price with Stripe' : 'Direct Links to Stripe Checkout' ); ?></h2>
					<?php if ( $has_deposits ) { ?>
						<p><?php echo esc_html( 'Give guests two payment buttons at checkout. For a $100 stay with a $25 deposit, they can pay $25 now or the full $100.' ); ?></p>
						<p><?php echo esc_html( 'In Business Medium, Business Large and MultiUser, set a deposit for the resource in Prices. Enable “Show deposit and total booking cost together” in Payment Setup and choose one-time payments in Stripe. Check the payment in Stripe before requesting a balance.' ); ?></p>
					<?php } ?>
					<p><?php echo esc_html( 'Payment links now open Stripe Checkout directly. Automatic cancellation revokes the payment link, and bookings in Trash can no longer start a new checkout.' ); ?></p>
				</div>
			</div>
		<?php } ?>
	</div>
	<?php
	$obj->expand_section_end( $section_parameters );
}

/**
 * Render the English-only Booking Calendar 12.0.2 release overview.
 *
 * @param object $obj Welcome-page renderer and image loader.
 * @return void
 */
function wpbc_welcome_section_12_0_2( $obj ) {
//	if ( ! class_exists( 'wpdev_bk_personal' ) ) {
//		return;
//	}

	$section_parameters = array( 'version_num' => '12.0.2', 'show_expand' => true );
	$obj->expand_section_start( $section_parameters );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">
		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0.2/wp_booking_calendar__customer_booking_resource_photos_placeholder.png' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'My Bookings cards with circular photos beside the booking resource names' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 30%;margin: 0;padding: 0;">
				<h2><?php echo esc_html( 'Resource Photos in My Bookings' ); ?></h2>
				<p><?php echo esc_html( 'Customers can recognize their bookings more easily when the My Bookings page shows a circular photo beside each Booking Resource name. The photo appears when one is set for that Resource and updates when you change it.' ); ?></p>
				<p><?php echo esc_html( 'Available with the [bookingcustomerlisting] shortcode in Booking Calendar Personal and higher editions.' ); ?></p>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0.2/wp_booking_calendar__inline_parent_resource_review_placeholder4.png' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Booking Resources inline review showing a move to Independent resource and its effect on parent capacity' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 30%;margin: 0;padding: 0;">
				<h2><?php echo esc_html( 'Change Parent Resources Inline' ); ?></h2>
				<p><?php echo esc_html( 'Business Large and MultiUser let you move a booking resource to another parent or make it independent directly in Edit rows. Review the effect on capacity and availability before saving. Existing bookings keep their assigned resources.' ); ?></p>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0.2/wp_booking_calendar__resource_changeover_times_placeholder.png' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Booking Resource Inspector showing the Changeover times policy and custom check-in and check-out fields' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 30%;margin: 0;padding: 0;">
				<h2><?php echo esc_html( 'Set Check-in and Check-out Times per Resource' ); ?></h2>
				<p><?php echo esc_html( 'Business Small and higher can now let each Booking Resource use the global changeover times, its own custom times, times from its Booking Form, or an inherited parent policy. The same effective times are used by booking forms, calendars, capacity checks, Google Calendar import, and availability search.' ); ?></p>
			</div>
		</div>

	</div>
	<?php
	$obj->expand_section_end( $section_parameters );
}

/**
 * Render the Booking Calendar 12.0 feature introduction.
 *
 * The release overview intentionally uses English-only strings because this
 * content changes frequently while a release is being prepared.
 *
 * @param object $obj Welcome-page renderer and image loader.
 *
 * @return void
 */
function wpbc_welcome_section_12_0( $obj ) {

	$section_parameters = array( 'version_num' => '12.0', 'show_expand' => true );
	$obj->expand_section_start( $section_parameters );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'Meet the New Timeline' ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<p><?php echo esc_html( 'Booking Calendar 12.0 introduces a completely redesigned administration Timeline for seeing Resources, bookings, working time, and unavailable periods in one responsive workspace. The previous Timeline remains available as Timeline Legacy while you become familiar with the new view.' ); ?></p>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/wp_booking_calendar__timeline_overview_placeholder_4.png' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'New Booking Calendar Timeline showing Resource rows, booking cards, date controls, and unavailable-time backgrounds' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'Expand a Resource into a Detailed Time Section' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'See each day vertically by time.' ); ?></strong> <?php echo esc_html( 'Expand any authorized Resource to show an All day band and a vertical time schedule beneath the normal Timeline row.  Appointment mode opens the first authorized Resource automatically, making exact-time bookings and availability easier to understand.' ); ?></li>
				</ul>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0;padding: 0;"> <!--src="<?php echo esc_attr( $obj->section_img_url( '12.0/video/wp_booking_calendar__timeline_times_section_navigation_01.gif' ) ); ?>" -->
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/wp_booking_calendar__timeline__times_section__1.png' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Timeline date navigation and Resource selector with search, ordering, page size, and Resource title settings' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 30%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Focus on the working hours you need.' ); ?></strong> <?php echo esc_html( 'Use Auto, working-day presets, Full day, precise start and end sliders, and Time zoom to adjust the visible hours without changing booking data or reloading the Timeline.' ); ?></li>
					<li><strong><?php echo esc_html( 'Work with exact timed bookings.' ); ?></strong> <?php echo esc_html( 'Read overlapping appointments, unavailable intervals, and booking boundaries against an hour-and-minute scale. Select empty time, move eligible bookings, or resize supported time boundaries with the same Review and Apply protections used by the main Timeline.' ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'Drag, Resize, and Review Schedule Changes' ); ?></h2>

			<p><strong><?php echo esc_html( 'Move a booking to another date or Resource.' ); ?></strong> <?php echo esc_html( 'Select an eligible booking and use its drag grip to move the complete schedule within the same Resource or to another visible authorized Resource. Full-day, timed, overnight, recurrent, and discontinuous schedules keep their duration and spacing.' ); ?></p>

			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/video/wp_booking_calendar__timeline_booking_resize_and_move_01.gif' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'New Booking Calendar Timeline showing navigation process' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 30%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Adjust supported start and end boundaries.' ); ?></strong> <?php echo esc_html( 'Accessible boundary controls provide a dashed preview for supported full-day and timed bookings. Exact saved minutes remain intact until a deliberate snapped change is released.' ); ?></li>
					<li><strong><?php echo esc_html( 'Confirm every change before it is saved.' ); ?></strong> <?php echo esc_html( 'A Previous-to-Proposed Review shows the new Resource, dates, times, and duration. Apply repeats authorization, availability before refreshing Timeline.' ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'Scroll, Navigate, and Organize Resources Faster' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Create your own Resource workspace.' ); ?></strong> <?php echo esc_html( 'Search and select authorized Resources, sort them by standard order, name, or ID, and choose 10, 20, 30, or 50 Resources per page. Business Large keeps parent groups together and shows checked, mixed, and unchecked group selection.' ); ?></li>
				</ul>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/video/wp_booking_calendar__timeline_resources_preferences_01.gif' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Timeline date navigation and Resource selector with search, ordering, page size, and Resource title settings' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Move through dates naturally.' ); ?></strong> <?php echo esc_html( 'Use Previous, Next, Today, or the date picker to reach an exact date. Scrolling toward either edge loads the neighboring period while keeping the visible date anchored and retaining a bounded cache for quick return navigation.' ); ?></li>
					<li><strong><?php echo esc_html( 'Remember the view per administrator and site.' ); ?></strong> <?php echo esc_html( 'Timeline restores the last successful date, range, scale, density, Resource selection, ordering, paging, and expanded Time Sections. Reset returns to the configured defaults without changing bookings.' ); ?></li>
					<li><strong><?php echo esc_html( 'Set booking titles per Resource.' ); ?></strong> <?php echo esc_html( 'Each Resource can inherit the global Timeline booking-title template or use its own authorized title template, with the Timeline refreshed immediately after saving.' ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'Create New Bookings Directly from Timeline' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/video/wp_booking_calendar__timeline_new_booking_01.gif' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Timeline empty-range selection and Add New Booking Inspector with Resource, schedule, form, cost preview, and Review action' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Select an empty date or time range.' ); ?></strong> <?php echo esc_html( 'Drag across a Resource row with a mouse, pen, or scroll-safe touch, or use the keyboard. Adjust either boundary, then review the Resource, exact dates and times, duration, availability, overlaps, capacity, and estimated Resource cost.' ); ?></li>
					<li><strong><?php echo esc_html( 'Complete the booking in a focused Inspector.' ); ?></strong> <?php echo esc_html( 'The Add New Booking Inspector keeps the selected Resource and schedule, lets you choose the authorized Booking Form, validates required fields, and shows a server-checked Review before creation.' ); ?></li>
					<li><strong><?php echo esc_html( 'Return to the updated schedule automatically.' ); ?></strong> <?php echo esc_html( 'After creation, Timeline reloads the authoritative booking and availability data, restores the working position, and closes the Inspector only after the new booking is visible.' ); ?></li>
					<li><strong><?php echo esc_html( 'Use the same workflow in every edition.' ); ?></strong> <?php echo esc_html( 'Free and Personal can create bookings from Timeline. Cost preview and cost correction are available in Business Small or higher, and the full Add Booking page remains available as a fallback.' ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'Preview and Edit Bookings without Losing Context' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/video/wp_booking_calendar__timeline_booking_details_01.gif' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Timeline booking with a quick Booking Overview and the full Booking Inspector showing Details, Dates, Costs, and Activity' ); ?>"
					style="margin:10px 0 50px;width:98%;height:auto;"
				/>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/video/wp_booking_calendar__timeline_booking_reschedule_01.gif' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Timeline booking with a quick Booking Overview and the full Booking Inspector showing Details, Dates, Costs, and Activity' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Open quick Booking Overviews.' ); ?></strong> <?php echo esc_html( 'Use a booking card information button to open a compact schedule and customer summary. Several Overviews can remain open, and a pinned Overview can be moved, resized, and kept in place while Timeline scrolls.' ); ?></li>
					<li><strong><?php echo esc_html( 'Use one consistent Booking Inspector.' ); ?></strong> <?php echo esc_html( 'Timeline, Booking Listing, Calendar, and Schedule now share the same Inspector with Booking Details, Dates, Costs where supported, and paginated Activity. The Inspector reproduces the form and field order saved with the booking, including Public and Private notes.' ); ?></li>
					<li><strong><?php echo esc_html( 'Change dates with a clear before-and-after Review.' ); ?></strong> <?php echo esc_html( 'The Date Editor restores the booking’s saved dates, supports current booking rules or individual dates, and handles full-day, first-date/last-date, and repeated-time schedules. Apply rechecks current availability, capacity, Seasons, changeovers, Appointment rules, and conflicts.' ); ?></li>
					<li><strong><?php echo esc_html( 'Reschedule without dragging.' ); ?></strong> <?php echo esc_html( 'Choose another authorized Resource, new dates, and exact times in the full Reschedule dialog. This keyboard-friendly workflow is also the fallback for booking shapes that cannot be changed directly on Timeline.' ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'Choose the right level of detail' ); ?></h2>
			<p><strong><?php echo esc_html( 'See the whole schedule clearly.' ); ?></strong> <?php echo esc_html( 'A fixed Resource pane stays aligned with compact booking cards for full-day, timed, overnight, recurrent, and multi-day bookings. Overlapping bookings use separate lanes, while clipped bookings show that their schedule continues outside the loaded dates.' ); ?></p>

			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/video/wp_booking_calendar__timeline_navigation_03.gif' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'New Booking Calendar Timeline showing navigation process' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Choose the right level of detail.' ); ?></strong> <?php echo esc_html( 'Switch between focused day, week, two-week, and month combinations, adjust visual density from 30% to 300%, and keep the Resource and date headers visible while you work.' ); ?></li>
					<li><strong><?php echo esc_html( 'Read availability without opening another page.' ); ?></strong> <?php echo esc_html( 'Striped backgrounds and a labelled legend distinguish blocked dates and times, unavailable weekdays, Working Time, Seasonal Availability, booking buffers, and Appointment buffers without relying on color alone.' ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'A Clearer Add Booking Workspace' ); ?></h2>

			<p><strong><?php echo esc_html( 'Choose the Resource and form first.' ); ?></strong> <?php echo esc_html( 'Booking Resource and Booking Form choices now share a clear section above the form while preserving edition, ownership, and reload behavior.' ); ?></p>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/wp_booking_calendar__admin_add_new_booking_1.png' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Add Booking workspace with Booking Resource and Booking Form choices above the form and the Settings Inspector on the right' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Keep important tools together.' ); ?></strong> <?php echo esc_html( 'The Settings Inspector retains the familiar Date selection and Calendar view controls, while Booking tools groups cost correction where supported with the temporary past-date option.' ); ?></li>
					<li><strong><?php echo esc_html( 'Keep email delivery visible.' ); ?></strong> <?php echo esc_html( 'Emails sending remains at the end of the Add Booking navigation and is also reflected in the Settings summary.' ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'Cleaner Navigation across Booking Calendar' ); ?></h2>
			<p><strong><?php echo esc_html( 'Give daily work more room.' ); ?></strong> <?php echo esc_html( 'Normal work pages begin with the Booking Calendar side menu minimized when no preference has been saved, while Settings starts expanded. Work, Settings, and fullscreen remember their choices independently.' ); ?></p>

			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/video/wp_booking_calendar__menu_expand_fullscreen_normal_view_01.gif' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Booking Calendar work page with a minimized side menu, horizontal navigation, breadcrumbs, and page actions' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'Use one consistent page header.' ); ?></strong> <?php echo esc_html( 'Authorized peer pages share a clear horizontal menu, current-page marker, breadcrumbs, version information, and responsive spacing without redundant one-link navigation rows.' ); ?></li>
					<li><strong><?php echo esc_html( 'Reach Booking Forms quickly.' ); ?></strong> <?php echo esc_html( 'Booking Forms now appears directly in the native WordPress Booking Calendar submenu in Classic, Appointments, and Rentals, immediately before Settings.' ); ?></li>
					<li><strong><?php echo esc_html( 'Find release highlights from the main menu.' ); ?></strong> <?php echo esc_html( 'What\'s New now appears after Settings and Setup Wizard with the same configured Settings access role, and remains before Upgrade to Pro in Free.' ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo esc_html( 'More Useful Improvements' ); ?></h2>
			<p><strong><?php echo esc_html( 'Duplicate Seasons.' ); ?></strong> <?php echo esc_html( 'Business Medium or higher can create an independent copy of a Conditional or Specific-date Season. In MultiUser, a super administrator can assign the copy to another activated owner without changing the source Season.' ); ?></p>

			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '12.0/wp_booking_calendar__duplicate_season_placeholder.png' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Seasons Inspector with Duplicate Season, owner selection, Cancel, and Save changes actions' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo esc_html( 'See accurate adjusted-cost hints.' ); ?></strong> <?php echo esc_html( 'Form Option Cost hints remain correct when Early Booking or Last-minute adjustments apply, so fixed additional costs are no longer reduced or displayed as zero.' ); ?></li>
					<li><strong><?php echo esc_html( 'Keep customer-facing errors private.' ); ?></strong> <?php echo esc_html( 'Booking conflict messages no longer expose internal per-date Resource or capacity diagnostics, and booking-date database lookups now normalize Booking IDs at the shared query boundary.' ); ?></li>
					<li><strong><?php echo esc_html( 'Translations' ); ?></strong> <?php echo esc_html( 'Completed 100% local translations: Spanish (Spain), Dutch, French (France), German, Italian, Japanese, Portuguese (Brazil), Ukrainian, Czech.' ); ?></li>
				</ul>
			</div>
		</div>
	</div>
	<?php
	$obj->expand_section_end( $section_parameters );
}
/**
 * Render Booking Calendar 11.9 What's New content.
 *
 * @param object $obj Welcome-page renderer and image loader.
 *
 * @return void
 */
function wpbc_welcome_section_11_9( $obj ) {

	$section_parameters = array( 'version_num' => '11.9', 'show_expand' => true );
	$obj->expand_section_start( $section_parameters );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">
		<div class="wpbc_wn_section" style="gap: 10px 32px;">
			<h2><?php echo ( 'A Simpler Setup Wizard for Every Booking Journey' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__setup_wizard_customer_journeys_placeholder_2.png' ) ); ?>"
					alt="<?php echo esc_attr( 'Booking Calendar Setup Wizard showing customer journey choices and the guided setup steps' ); ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
				<p><?php echo ( 'The redesigned Setup Wizard starts with one practical question: how should customers book? After you choose the answer, it presents only the settings needed for that booking flow instead of asking you to configure every Booking Calendar option.' ); ?></p>
				<ul>
					<li><strong><?php echo ( 'Begin with the right next step.' ); ?></strong> <?php echo ( 'A first activation from Plugins opens Setup Wizard directly, while a manual update opens What\'s New after the update without interrupting automatic, command-line, or managed live-demo maintenance.' ); ?></li>
					<li><strong><?php echo ( 'Follow a focused path.' ); ?></strong> <?php echo ( 'The wizard guides you through the matching Date Selection, Booking Resources or Services, time choices, availability, Booking Form, appearance, publishing, and review steps.' ); ?></li>
					<li><strong><?php echo ( 'Start from the right defaults.' ); ?></strong> <?php echo ( 'Journey-aware recommendations select compatible date behavior and Booking Form templates. Multi-date time journeys also configure their Start and End Times, with Working Hours available only when you want that extra restriction.' ); ?></li>
					<li><strong><?php echo ( 'Publish and test the result clearly.' ); ?></strong> <?php echo ( 'Non-guided journeys start with a direct Booking Form page, Review links to the published page, and the testing window places your configured page before separate starter examples.' ); ?></li>
					<li><strong><?php echo ( 'Save as you go.' ); ?></strong> <?php echo ( 'Each step saves its settings, unfinished setup can resume later, and the final Setup overview provides clear links for testing, publishing, and future changes.' ); ?></li>
				</ul>
				<h3><?php echo ( 'Choose the customer journey that matches your business' ); ?></h3>
				<div style="display:flex;flex-wrap:wrap;gap:18px;">
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_single_full_day_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar with one complete date selected for a Single full day booking' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Single full day' ); ?></h4>
						<p><?php echo ( 'Customers reserve one complete date without choosing a time.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'One-day rentals, events and daily reservations.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_multiple_independent_full_days_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar with several separate dates selected for a Multiple independent full days booking' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Multiple independent full days' ); ?></h4>
						<p><?php echo ( 'Customers select several separate full dates in one booking.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Bookings that cover several non-consecutive days.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_flexible_date_range_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar with the first and last date selected for a Flexible date range booking' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Flexible date range' ); ?></h4>
						<p><?php echo ( 'Customers choose the first and last date of a variable-length booking.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Stays and rentals whose length varies by booking.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_fixed_length_date_range_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar with an automatically selected Fixed-length date range' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Fixed-length date range' ); ?></h4>
						<p><?php echo ( 'Customers choose a start date and the configured range is selected automatically.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Weekend, multi-day and weekly packages.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_check_in_out_changeover_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar showing arrival and departure boundaries for a Check-in and check-out changeover booking' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Check-in & check-out changeover' ); ?></h4>
						<p><?php echo ( 'Customers choose arrival and departure dates with changeover boundaries.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Accommodation and rentals with arrival and departure times.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_fixed_time_slots_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar and predefined appointment choices for a Fixed time slots booking' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Fixed time slots' ); ?></h4>
						<p><?php echo ( 'Customers select one predefined available time slot.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Classes, consultations and fixed timetables.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_start_end_time_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar with separate start and end choices for a Start and end time booking' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Start & end time' ); ?></h4>
						<p><?php echo ( 'Customers choose both ends of a flexible appointment time range.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Flexible appointments, equipment use and variable-duration work.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_start_time_duration_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar with start-time and duration choices for a Start time and duration booking' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Start time + duration' ); ?></h4>
						<p><?php echo ( 'Customers choose a start time and one of the available durations.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Appointments offered in standard duration choices.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_repeated_time_multiple_dates_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Calendar with multiple dates sharing one selected time for a repeated-time booking' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Repeat one time on multiple dates' ); ?></h4>
						<p><?php echo ( 'Customers select several dates and use the same time on every selected date.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Recurring sessions submitted together for the same daily time.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_first_date_start_last_date_end_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Multi-day calendar with a start time on the first date and an end time on the last date' ); ?>"
							style="display:block;margin:0 auto 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'First-date start & last-date end' ); ?></h4>
						<p><?php echo ( 'Customers choose a start on the first date and an end on the last date.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Multi-day bookings with different arrival and departure times.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__journey_guided_appointment_flow_placeholder.png' ) ); ?>"
							width="420"
							height="236"
							loading="lazy"
							alt="<?php echo esc_attr( 'Guided appointment sequence showing Service, Provider, Date, Time, and Details steps' ); ?>"
							style="display:block;margin:0 0 12px;width:100%;max-width:300px;height:auto;"
						/>
						<h4><?php echo ( 'Guided appointment flow' ); ?></h4>
						<p><?php echo ( 'Customers choose a Service, Provider and available start time step by step.' ); ?></p>
						<p><strong><?php echo ( 'Best for:' ); ?></strong> <?php echo ( 'Businesses with several Services or Providers.' ); ?></p>
					</div>
					<div class="wpbc_wn_col" style="flex:1 1 28%;min-width:240px;margin:0;padding:12px;"></div>
				</div>
			</div>
		</div>
		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<h2><?php echo( 'Select the Date Range You Point To' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__range_selection_pointer_period_placeholder.gif' ) ); ?>"
					width="1600"
					height="900"
					loading="lazy"
					alt="<?php echo esc_attr( 'Booking calendar highlighting the valid date range that contains the pointed date' ); ?>"
					style="margin:10px 0;width:98%;height:auto;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo( 'Keep hover and click together.' ); ?></strong> <?php echo( 'Fixed and Dynamic range selection now previews and selects the same valid period containing the date a visitor points to.' ); ?></li>
					<li><strong><?php echo( 'Recover from an invalid range.' ); ?></strong> <?php echo( 'Invalid end dates clear the open Dynamic range so the next click starts again, while conditional Season, weekday, and exact-date rules use the actual range start.' ); ?></li>
					<li><span><?php echo( 'Available in the  Booking Calendar Business Medium or igher versions' ); ?></span> <?php ?></li>
				</ul>
			</div>
		</div>
		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<h2><?php echo ( 'Prevent Unbookable Date Gaps' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<p><strong><?php echo ( 'Before' ); ?></strong></p>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__unbookable_date_gaps_before_placeholder.png' ) ); ?>"
					alt="<?php echo esc_attr( 'Booking calendar before enabling Unbookable date gaps, with a short bounded opening still shown as selectable' ); ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<p><strong><?php echo ( 'After' ); ?></strong></p>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__unbookable_date_gaps_after_placeholder.png' ) ); ?>"
					alt="<?php echo esc_attr( 'Booking calendar after enabling Unbookable date gaps, with the same impossible opening shown as unavailable' ); ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo ( 'Stop visitors at impossible openings.' ); ?></strong> <?php echo ( 'Business Small and higher editions can optionally show a bounded opening as unavailable when no configured fixed or dynamic date range can fit.' ); ?></li>
					<li><strong><?php echo ( 'Follow the active booking rules.' ); ?></strong> <?php echo ( 'The calendar respects permitted range lengths, start weekdays, conditional date and Season rules, changeovers, pending dates, and Resource capacity before marking the opening unavailable.' ); ?></li>
				</ul>
			</div>
		</div>
		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<h2><?php echo ( 'Manage Split Working Time' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.9/wp_booking_calendar__schedule_rules_multi_interval_placeholder.png' ) ); ?>"
					alt="<?php echo esc_attr( 'Schedule and Rules Working Time editor showing two non-overlapping intervals for one weekday with Add interval and remove actions' ); ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo ( 'Keep breaks in the normal week.' ); ?></strong> <?php echo ( 'Add several non-overlapping Working Time intervals to a weekday so gaps such as lunch remain unavailable.' ); ?></li>
					<li><strong><?php echo ( 'Use the same schedule everywhere.' ); ?></strong> <?php echo ( 'Schedule & Rules reads and saves default and Resource-specific intervals used by the Setup Wizard and appointment availability.' ); ?></li>
				</ul>
			</div>
		</div>
		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<h2><?php echo ( 'New Appointment Services Booking Flow' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.9/appointments_services_flow_02.png' ) ); ?>"
					alt="<?php echo esc_attr( 'Appointment Services booking form with a live selection summary, calendar, duration, and start-time choices' ); ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo ( 'See the appointment before continuing.' ); ?></strong> <?php echo ( 'Visitors choose a Service duration, date, and start time while a live summary shows the selected date, start, and end time.' ); ?></li>
					<li><strong><?php echo ( 'Finish in a focused second step.' ); ?></strong> <?php echo ( 'Customer details, Terms agreement, Back, and Book appointment actions stay together on one responsive page.' ); ?></li>
					<li><strong><?php echo ( 'Keep existing forms unchanged.' ); ?></strong> <?php echo ( 'The new flow is used for newly created Appointment Services forms without replacing existing forms or their templates.' ); ?></li>
				</ul>
			</div>
		</div>






		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<div class="wpbc_wn_section" style="gap: 10px 50px;">
					<h2><?php echo ( 'Add a Country List Visually' ); ?></h2>
					<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
						<ul>
							<li><strong><?php echo ( 'Add a ready-made country selector.' ); ?></strong> <?php echo ( 'Drag the Country List field into a visual booking form, then configure its label, help text, and validated default country.' ); ?></li>
							<li><strong><?php echo ( 'Keep form output synchronized.' ); ?></strong> <?php echo ( 'Saving generates the supported Country shortcode in Advanced Mode and its matching Booking Data token.' ); ?></li>
						</ul>
					</div>
				</div>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<div class="wpbc_wn_section" style="gap: 10px 50px;">
					<h2><?php echo ( 'Add Discount Coupons Visually' ); ?></h2>
					<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
						<ul>
							<li><strong><?php echo ( 'Add the coupon input without editing code.' ); ?></strong> <?php echo ( 'Business Large and higher editions can drag one Discount Coupon field into a visual booking form and configure its content and appearance.' ); ?></li>
							<li><strong><?php echo ( 'See edition requirements clearly.' ); ?></strong> <?php echo ( 'Lower editions show an upgrade badge and explanation without publishing an unsupported coupon input.' ); ?></li>
							<li><strong><?php echo ( 'Keep form output synchronized.' ); ?></strong> <?php echo ( 'Saving generates the Coupon shortcode in Advanced Mode and its matching Booking Data token.' ); ?></li>
						</ul>
					</div>
				</div>
			</div>
		</div>

	</div>
	<?php
	$obj->expand_section_end( $section_parameters );
}

/**
 * Render Booking Calendar 11.8.1 What's New content.
 *
 * @param object $obj Welcome-page renderer and image loader.
 *
 * @return void
 */
function wpbc_welcome_section_11_8_1( $obj ) {

	$section_parameters = array( 'version_num' => '11.8.1', 'show_expand' => true );
	$obj->expand_section_start( $section_parameters );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>


	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<div class="wpbc_wn_section" style="gap: 10px 50px;">
					<h2><?php echo( 'Clearer First-Run Setup' ); ?></h2>
					<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.8.1/wp_booking_calendar__first_run_starter_pages_prompt_placeholder.png' ) ); ?>"
							alt="<?php echo esc_attr( 'First-run starter booking pages invitation with public-page links' ); ?>"
							style="margin:10px 0;width:98%;"
						/>
					</div>
					<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
						<ul>
							<li><strong><?php echo( 'Choose Setup when you are ready.' ); ?></strong> <?php echo( 'New installations show one focused invitation on Booking Listing. Start guided Setup immediately or postpone it; either choice is remembered.' ); ?></li>
							<li><strong><?php echo( 'Test the visitor experience immediately.' ); ?></strong> <?php echo( 'A second one-time window shows complete previews and links to valid published starter pages, including the resource-first Resource Selection workflow. Automatic dismissal is remembered for that administrator and site, while manual reopening remains available from the Booking Listing welcome panel. Live demos also show the welcome section without saving a shared dismissal. The top Booking Calendar menu keeps the public links in a predictable workflow order and places the Home page last.' ); ?></li>
						</ul>
					</div>
				</div>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<div class="wpbc_wn_section" style="gap: 10px 50px;">
					<h2><?php echo( 'Time-Slot Booking Flow' ); ?></h2>
					<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
						<img
							src="<?php echo esc_attr( $obj->section_img_url( '11.8.1/wp_booking_calendar__time-slots-booking-form-2-columns.png' ) ); ?>"
							alt="<?php echo esc_attr( 'Two-column time-slot booking form with a calendar and live date and time summary' ); ?>"
							style="margin:10px 0;width:98%;"
						/>
					</div>
					<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
						<ul>
							<li><strong><?php echo( 'Choose date and time together.' ); ?></strong> <?php echo( 'The calendar, time choices, and live Date, Start Time, and End Time summary share one clear first step.' ); ?></li>
							<li><strong><?php echo( 'Finish details on a focused second step.' ); ?></strong> <?php echo( 'Visitors continue to contact, guest, and Terms fields before sending the booking.' ); ?></li>
							<li><strong><?php echo( 'Ready to find and reuse.' ); ?></strong> <?php echo( 'When initially added, the Time-Slots template appears first overall and, within Full Days, Two Columns appears before Vertical. Clean installations use the Time-Slots template on their starter page. Updates preserve existing forms, pages, custom URLs, and installed template copies.' ); ?></li>
						</ul>
					</div>
				</div>
			</div>
		</div>


	</div>
	<?php
	$obj->expand_section_end( $section_parameters );
}

/**
 * Render Booking Calendar 11.8 What's New content.
 *
 * Booking Modes and the Full-Day Form Builder template are available in every
 * edition. Seasonal Availability and the Business Large Searchable Resources
 * catalog remain protected by their existing feature, edition, and current-user
 * gates. Image placeholders must be replaced by verified, edition-appropriate
 * captures before release.
 *
 * @param object $obj Welcome-page renderer and image loader.
 *
 * @return void
 */
function wpbc_welcome_section_11_8( $obj ) {

	$section_parameters = array( 'version_num' => '11.8', 'show_expand' => true );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	$obj->expand_section_start( $section_parameters );
	?>
	<div class="wpbc_wn_container">
		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<h2><?php echo( '2 New Full-Day Booking Form Templates' ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.8/wp_booking_calendar__form_2_columns_hints_full_days.png' ) ); ?>"
					alt="<?php echo esc_attr( 'Two-column full-day booking form with a calendar, date summary, and customer details' ); ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo( 'Start with a clear two-column layout.' ); ?></strong> <?php echo( 'Customers select dates in the calendar, then review their Check-in, Check-out, and Days beside the customer details.' ); ?></li>
					<li><strong><?php echo( 'Vertical full-day layout.' ); ?></strong> <?php echo( 'Vertical full-day booking form with a ability to use a two-month calendar and date summary' ); ?></li>
					<li><strong><?php echo( 'Designed for full-day bookings.' ); ?></strong> <?php echo( 'Use the live date summary with your saved full-day or changeover settings to make each selection easier to understand.' ); ?></li>
					<li><strong><?php echo( 'Apply it when you need it.' ); ?></strong> <?php echo( 'The templates are available in Form Builder without replacing existing forms or changing first-install defaults. Confirm its starter Terms links before publishing.' ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<h2><?php echo( 'New Seasonal Availability Catalog' ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.8/wp_booking_calendar__season_availability_review_placeholder_3.png' ) ); ?>" alt="<?php echo esc_attr( 'Availability listing with Resource names, default-status labels, search and view controls' ); ?>" style="margin:5px 0;width:100%;" />
				<p style="text-align:center;font-style: italic;font-size:0.8em;"><strong><?php echo 'Minimum edition:'; ?></strong> <?php echo 'Booking Calendar Business Medium or higher.'; ?></p>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 20%;margin: 0;padding: 0;">

				<ul>
					<li data-wpbc-availability-feature="overview"><strong><?php echo( 'Availability at a glance.' ); ?></strong> <?php echo( 'Find your Resources in a clear list or Card view. See each Resource’s default availability below its name, search for the one you need, and choose the columns you want to see.' ); ?></li>
					<li data-wpbc-availability-feature="preview"><strong><?php echo( 'See your seasonal dates clearly.' ); ?></strong> <?php echo( 'Green dates are available and gray dates are unavailable according to your seasonal settings. Hover over a Resource or focus a control in its row to see which Season applies. The preview shows seasonal settings, not existing bookings or remaining capacity.' ); ?></li>
				</ul>
			</div>
		</div>
		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding: 0;">
				<ul>
					<li data-wpbc-availability-feature="bulk"><strong><?php echo( 'Update selected Resources together.' ); ?></strong> <?php echo( 'Select Resources and choose Edit selected to set their default availability, add one Season exception, or remove one Season exception. Other assignments are kept. Review every proposed change before applying; updated Resources are highlighted after a successful save.' ); ?></li>
				</ul>
			</div>
		</div>
		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<div class="wpbc_wn_col" style="flex: 1 1 20%;margin: 0;padding: 0;">
				<ul>
					<li data-wpbc-availability-feature="inspector"><strong><?php echo( 'Edit availability without leaving the list.' ); ?></strong> <?php echo( 'Open a Resource in the new sidebar editor. Choose its default, add Season exceptions, turn them on or off, and preview their dates. A plain-language overview explains the result before you review and apply your changes.' ); ?></li>
					<li data-wpbc-availability-feature="inline"><strong><?php echo( 'Change defaults directly in the list.' ); ?></strong> <?php echo( 'Choose Edit rows to change default availability for several Resources without opening each one. Changed rows are marked so you can check your work, then review the effect on existing Seasons before applying.' ); ?></li>
				</ul>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.8/wp_booking_calendar__season_availability__inspector_edit_season_availability_3.png' ) ); ?>" alt="<?php echo esc_attr( 'Seasonal Availability inspector showing default availability, ordered Season exceptions and a selected Season date preview' ); ?>" style="margin:5px 0;width:100%;" />
				<p style="text-align:center;font-style: italic;font-size:0.8em;"><strong><?php echo 'Minimum edition:'; ?></strong> <?php echo 'Booking Calendar Business Medium or higher.'; ?></p>
			</div>
		</div>


		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<h2><?php echo( 'New Searchable Resources Catalog' ); ?></h2>
			<div class="wpbc_wn_col"  style="flex: 1 1 40%;margin: 0;padding: 0;">
				<?php // Replace this placeholder with the final 11.8 Searchable Resources Catalog screenshot before release. ?>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.8/wp_booking_calendar__searchable_resources_catalog_placeholder.png' ) ); ?>"
					alt="<?php echo esc_attr( 'Searchable Resources Catalog with status filters, presentation columns, and Resource editing controls' ); ?>"
					style="margin:10px 0;width:98%;"
				/>
				<p style="text-align:center;font-style: italic;font-size:0.8em;"><strong><?php echo 'Minimum edition:'; ?></strong> <?php echo 'Booking Calendar Business Large or higher.'; ?></p>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo( 'Control each search result in one place.' ); ?></strong> <?php echo( 'Open the direct Search Availability > Searchable Resources link, then edit Search visibility, result title, description, image, landing page, and supported criteria from the Inspector or directly in catalog rows. Search form, results, and options each have their own neighboring link.' ); ?></li>
					<li><strong><?php echo( 'Find the right Resources quickly.' ); ?></strong> <?php echo( 'Switch between All, Searchable, and Not searchable Resources, then use focused table views, compact rows, or image-led Cards.' ); ?></li>
					<li><strong><?php echo( 'Review changes before saving.' ); ?></strong> <?php echo( 'Stage direct, inline, and selected-Resource updates, review the affected fields, and apply only the changes you approve.' ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap: 10px 50px;">
			<h2><?php echo( 'More Reliable Administration Modes' ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo( 'Choose the view that fits your work.' ); ?></strong> <?php echo( 'Switch between Classic, Appointments, and Rentals while continuing to use the familiar Booking Calendar pages and saved configuration.' ); ?></li>
					<li><strong><?php echo( 'See the pages available to you.' ); ?></strong> <?php echo( 'Each mode shows the pages provided by your installed edition and add-ons while safely omitting unavailable features.' ); ?></li>
				</ul>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 0;padding: 0;">
				<ul>
					<li><strong><?php echo( 'Continue where you were working.' ); ?></strong> <?php echo( 'When possible, switching modes keeps the current Booking Calendar page and section, with a safe destination used when the equivalent page is unavailable.' ); ?></li>
					<li><strong><?php echo( 'Complete Setup in five steps.' ); ?></strong> <?php echo( 'The streamlined Setup flow now finishes in Form Builder, and the overlapping floating Setup Bar is disabled by default.' ); ?></li>
				</ul>
			</div>
		</div>

	</div>
	<?php
	$obj->expand_section_end( $section_parameters );
}

/**
 * What's New section for Booking Calendar 11.7.
 *
 * @param object $obj Welcome-page renderer.
 *
 * @return void
 */
function wpbc_welcome_section_11_7( $obj ) {

	$section_param_arr = array( 'version_num' => '11.7', 'show_expand' => true );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	$prices_inspector_sections = array(
		array(
			'title'           => 'Base Cost',
			'image'           => '11.7/wp_booking_calendar__prices_catalog_base_cost_placeholder.png',
			'alt'             => 'Prices inspector showing the Base Cost editor with a decimal amount and synchronized slider',
			'minimum_edition' => 'Booking Calendar Business Medium or higher.',
			'purpose'         => 'Use Base Cost to define the normal starting price for this Resource before date, duration, deposit, and booking-time adjustments are applied.',
			'description'     => 'Enter an exact Resource price, including decimals, or use the synchronized slider. The inspector also shows the owner currency and charging period that control how the value is understood.',
		),
		array(
			'title'           => 'Seasonal Rates',
			'image'           => '11.7/wp_booking_calendar__prices_catalog_seasonal_rates_placeholder.png',
			'alt'             => 'Prices inspector showing ordered Seasonal Rates with On and Off controls',
			'minimum_edition' => 'Booking Calendar Business Medium or higher.',
			'purpose'         => 'Use Seasonal Rates when the same Resource should cost more or less on holidays, weekends, high seasons, or other reusable date periods.',
			'description'     => 'Add fixed or percentage Seasonal Rates, switch saved rates On or Off without losing their settings, search authorized Seasons, and control evaluation order with drag or keyboard actions.',
		),
		array(
			'title'           => 'Duration-Based Costs',
			'image'           => '11.7/wp_booking_calendar__prices_catalog_duration_costs_placeholder.png',
			'alt'             => 'Prices inspector showing ordered Duration-Based Cost rules and a separate LAST-day value',
			'minimum_edition' => 'Booking Calendar Business Medium or higher.',
			'purpose'         => 'Use Duration-Based Costs when the price should change according to how many days a customer books.',
			'description'     => 'Build ordered From, For, Together, and LAST rules with fixed, percentage, or added amounts. Optional Season conditions, synchronized controls, and separate LAST-day previews make each rule easier to understand.',
		),
		array(
			'title'           => 'Partial Payment',
			'image'           => '11.7/wp_booking_calendar__prices_catalog_partial_payment_placeholder.png',
			'alt'             => 'Prices inspector showing a Partial Payment preview with due-now and balance amounts',
			'minimum_edition' => 'Booking Calendar Business Medium or higher.',
			'purpose'         => 'Use Partial Payment when customers should pay a deposit at booking and the remaining balance later instead of paying the full total immediately.',
			'description'     => 'Configure a percentage or fixed deposit with optional lead-time and Season conditions. The live preview separates the configured value from the amount currently due and shows the remaining balance and calculation basis.',
		),
		array(
			'title'           => 'Early Booking Adjustment',
			'image'           => '11.7/wp_booking_calendar__prices_catalog_early_booking_placeholder.png',
			'alt'             => 'Prices inspector showing an Early Booking discount preview and qualifying date range',
			'minimum_edition' => 'Booking Calendar Business Medium or higher.',
			'purpose'         => 'Use Early Booking Adjustment to encourage advance reservations by reducing the price when check-in is sufficiently far away.',
			'description'     => 'Offer fixed or percentage reductions for sufficiently early check-ins. The date ruler shows site today, the inclusive threshold, the selected check-in, and whether the authorized Season condition applies.',
		),
		array(
			'title'           => 'Late Booking Adjustment',
			'image'           => '11.7/wp_booking_calendar__prices_catalog_last_minute_placeholder.png',
			'alt'             => 'Prices inspector showing a Last-Minute discount preview and near-term qualifying date range',
			'minimum_edition' => 'Booking Calendar Business Medium or higher.',
			'purpose'         => 'Use Late Booking Adjustment to help fill near-term availability by reducing the price for check-ins inside a short booking window.',
			'description'     => 'Offer fixed or percentage reductions for near-term check-ins. The preview clearly shows the inverse date range and exclusive boundary, while saving this section leaves Early Booking settings unchanged.',
		),
	);

	$obj->expand_section_start( $section_param_arr );
	?>
	<div class="wpbc_wn_container">
		<div class="wpbc_wn_section">
			<h2><?php echo 'A New Prices Catalog'; ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // Replace this placeholder with the final 11.7 Prices Catalog screenshot before release. ?>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.7/wp_booking_calendar__prices_catalog_overview_placeholder.png' ) ); ?>"
					alt="<?php echo 'Prices Catalog showing Resource pricing summaries, previews, filters, layouts, and the right-side inspector'; ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<p><strong><?php echo 'Minimum edition:'; ?></strong> <?php echo 'Booking Calendar Business Medium or higher.'; ?></p>
				<p><strong><?php echo 'Why use it:'; ?></strong> <?php echo 'Use the Prices Catalog to review and manage all Resource-owned pricing rules from one page instead of opening several separate pricing screens.'; ?></p>
				<ul>
					<li><?php echo 'Manage Resource pricing from the familiar Booking Calendar > Prices page with search, filtering, sorting, paging, layouts, customizable columns, and clear pricing previews.'; ?></li>
					<li><?php echo 'Expand a Resource to open direct links for Base Cost, Seasonal Rates, Duration-Based Costs, Partial Payment, Early Booking, and Last-Minute adjustments, together with owner Pricing context and authorized external settings.'; ?></li>
					<li><?php echo 'The right-side inspector keeps each pricing area focused, validates current authorized values before saving, and protects changes made by another request.'; ?></li>
					<li><?php echo 'Need more time before switching? Enable Use legacy pages to temporarily restore the previous Prices listing without migrating or resetting pricing data.'; ?></li>
					<li><?php echo 'Catalog previews cover Resource-owned pricing. Booking Form option costs, coupons, taxes, payment fees, additional Resources, and other later adjustments can still change the final booking total.'; ?></li>
				</ul>
			</div>
		</div>

		<?php foreach ( $prices_inspector_sections as $prices_inspector_section ) { ?>
			<div class="wpbc_wn_section">
				<h2><?php echo esc_html( $prices_inspector_section['title'] ); ?></h2>
				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
					<?php // Replace this placeholder with the final 11.7 inspector screenshot before release. ?>
					<img
						src="<?php echo esc_attr( $obj->section_img_url( $prices_inspector_section['image'] ) ); ?>"
						alt="<?php echo esc_attr( $prices_inspector_section['alt'] ); ?>"
						style="margin:10px 0;width:98%;"
					/>
				</div>
				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
					<p><strong><?php echo 'Minimum edition:'; ?></strong> <?php echo esc_html( $prices_inspector_section['minimum_edition'] ); ?></p>
					<p><strong><?php echo 'Why use it:'; ?></strong> <?php echo esc_html( $prices_inspector_section['purpose'] ); ?></p>
					<p><?php echo esc_html( $prices_inspector_section['description'] ); ?></p>
				</div>
			</div>
		<?php } ?>

		<div class="wpbc_wn_section">
			<h2><?php echo 'Clearer Left Sidebar Navigation'; ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 40%;margin: 10px 0;">
				<p><strong><?php echo 'Minimum edition:'; ?></strong> <?php echo 'Booking Calendar Free. This improvement is available in every edition.'; ?></p>
				<p><strong><?php echo 'Why use it:'; ?></strong> <?php echo 'Use the grouped navigation to find administration pages faster and keep the current page visible in long menus.'; ?></p>
				<ul>
					<li><?php echo 'The grouped left menu keeps Appointments, Services, Providers, Availability, Pricing, and Settings easier to scan while preserving the familiar WordPress administration area.'; ?></li>
					<li><?php echo 'Long menus automatically bring the exact current page into view, and the Minimize control now remembers and restores the visible sidebar state reliably.'; ?></li>
				</ul>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 10px 0;">
				<?php // Replace this placeholder with the final 11.7 navigation screenshot before release. ?>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.7/wp_booking_calendar__left_sidebar_navigation_placeholder.png' ) ); ?>"
					alt="<?php echo 'Booking Calendar administration showing the grouped left sidebar navigation and selected page'; ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo 'More Improvements in 11.7'; ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // Replace these placeholders with the final 11.7 Cost correction screenshots before release. ?>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.7/wp_booking_calendar__add_booking_cost_correction_placeholder.png' ) ); ?>"
					alt="<?php echo 'Add Booking inspector showing the Cost correction number and slider controls'; ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<p><strong><?php echo 'Minimum edition for Cost correction:'; ?></strong> <?php echo 'Booking Calendar Business Small or higher.'; ?></p>
				<p><strong><?php echo 'Why use it:'; ?></strong> <?php echo 'Use Cost correction when an administrator needs to replace the automatically calculated total for one manually created Booking or Appointment.'; ?></p>
				<ul>
					<li><?php echo 'Optionally set an exact final total while adding a Booking or Appointment. Leave the field empty to keep normal automatic pricing.'; ?></li>
					<li><?php echo 'Applied Cost corrections continue through the established deposit, balance, notification, and cost-note workflow.'; ?></li>
					<li><?php echo 'All editions: Full Screen preferences now remain consistent between Booking Calendar pages, including WordPress installations in subdirectories.'; ?></li>
					<li><?php echo 'All editions: Form Builder Select fields now keep Value different from label turned off after saving and continue synchronizing option values with their labels.'; ?></li>
					<li><?php echo 'Business Medium and higher: Prices Catalog editing keeps Changed indicators compact, and inspector actions retain readable icon spacing in left-to-right and right-to-left layouts.'; ?></li>
				</ul>
			</div>
		</div>
	</div>
	<?php
	$obj->expand_section_end( $section_param_arr );
}

/**
 * What's New section for Booking Calendar 11.6.
 *
 * @param object $obj Welcome-page renderer.
 *
 * @return void
 */
function wpbc_welcome_section_11_6( $obj ) {
	$section_param_arr = array( 'version_num' => '11.6', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );

	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section">
			<h2><?php echo 'A New Booking Resources Catalog'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__booking_resources_catalog_placeholder.png' ) ); ?>" alt="<?php  echo 'New Booking Resources catalog'; ?>" style="margin:10px 0;width:98%;" />
				<div style="text-align: center;font-style: italic;font-size: 0.9em;">This screenshot demonstrates some features available exclusively in the Pro versions (including price, capacity, ...)</div>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Find and organize Booking Resources faster with **search, filtering, sorting, pagination, saved views, and customizable columns**.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Choose the **Default, Compact, or Cards layout** while keeping the same Resource information and management tools.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Use responsive, keyboard-friendly controls with improved mobile, RTL, wide-table, and shortened-text handling.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo( 'A Native Seasons Catalog' ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img
					src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__seasons_02.png' ) ); ?>"
					alt="<?php echo( 'Seasons catalog showing reusable date rules and their usage' ); ?>"
					style="margin:10px 0;width:98%;"
				/>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo( 'Business Medium and higher editions can search, filter, sort, and paginate Seasons in Default, Compact, or Cards layouts with customizable columns and site-local preferences.' ); ?></li>
					<li><?php echo( 'Create and edit Conditional or Specific-date Seasons in a native right-side inspector with guided controls, color selection, a live twelve-month preview, and the standard Booking Calendar datepicker.' ); ?></li>
					<li><?php echo( 'Select Seasons and review server-approved safe title changes inline or in bulk before applying them.' ); ?></li>
					<li><?php echo( 'Review single or bulk deletion impact, follow authorized links to affected configuration, and keep referenced Seasons protected without silently rewriting related settings.' ); ?></li>
					<li><?php echo( 'Open the reusable Seasons catalog from its dedicated Booking Calendar navigation group between Availability and Pricing; Season Availability remains under Availability, while legacy Season editors remain available through the rollback setting.' ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo 'Richer Resource Profiles and Publishing'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__resource_profiles_and_publishing_placeholder.png' ) ); ?>" alt="<?php echo 'Booking Resource profile and publishing tools'; ?>" style="margin:10px 0;width:98%;" />
				<div style="text-align: center;font-style: italic;font-size: 0.9em;">This screenshot demonstrates some features available exclusively in the Pro versions (including price, ...)</div>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Add a recognizable **title, photo, and description** to each Booking Resource.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Review booking, publishing, pricing, structure, ownership, and availability information without leaving the catalog.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Free version users can edit and publish the included Booking Resource directly from the catalog.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo 'New Resource Catalog Layouts for Booking Pages'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__frontend_resource_catalog_placeholder_01.png' ) ); ?>" alt="<?php echo 'Responsive Booking Resource Catalog layouts'; ?>" style="margin:10px 0;width:98%;" />
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__frontend_resource_catalog_placeholder_02.png' ) ); ?>" alt="<?php echo 'Responsive Booking Resource Catalog layouts'; ?>" style="margin:10px 0;width:98%;" />
			</div>
			<div style="text-align: center;font-style: italic;font-size: 0.9em; margin: 0 auto;">These screenshots demonstrates some features available exclusively in the Pro versions.</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Transform the **[booking_resource_selector]** shortcode into a visual, searchable **Resource Catalog** for your booking pages.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Choose a responsive **Grid or List layout** that adapts to desktop, tablet, and mobile screens.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Configure Resource images, descriptions, hierarchy, availability, and price summaries to help customers compare their options.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Customers can search the catalog and select the right Resource before its native booking calendar and form open on the same page.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo 'A More Flexible Services Catalog'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__services_catalog_placeholder.png' ) ); ?>" alt="<?php echo 'Services catalog layouts and editing tools'; ?>" style="margin:10px 0;width:98%;" />
				<div style="text-align: center;font-style: italic;font-size: 0.9em;">This screenshot demonstrates some features available exclusively in the Pro versions (including price, ...)</div>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Manage Services in responsive **Default, Compact, or Cards layouts**, with search, Provider filtering, sorting, and customizable columns.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Select Services, edit current server-approved fields inline or in reviewed bulk changes, or use the **right-side Service editor** without leaving the catalog.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Review changes in the same clear **before-and-after cards** used by Booking Resources and Seasons before applying them.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Permanently delete unreferenced Services through a reviewed impact and confirmation step; protected Services provide authorized links to affected Appointments or saved Appointment pages.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo 'Faster and Safer Resource Management'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__resource_management_placeholder.png' ) ); ?>" alt="<?php echo 'Booking Resource editing and review workflow'; ?>" style="margin:10px 0;width:98%;" />
				<div style="text-align: center;font-style: italic;font-size: 0.9em;">This screenshot demonstrates some features available exclusively in the Pro versions (including price, ...)</div>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Select rows, edit safe fields inline, or use the **right-side Resource editor** while staying in the catalog.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Paid versions add guided single or batch creation and reviewed bulk changes for the fields available in each edition.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Preview important changes in consistent **before-and-after cards** before applying them, with server-side permission, ownership, edition, and stale-review checks.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Reviewed deletion warns about existing bookings, links authorized users to the affected records, and protects parent and child Resource relationships.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo 'Hierarchy and Capacity Tools (Business Large and Higher Editions)'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__hierarchy_and_capacity_placeholder_02.png' ) ); ?>" alt="<?php echo 'Booking Resource hierarchy and capacity tools'; ?>" style="margin:10px 0;width:98%;" />
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<?php // Replace this placeholder with the final 11.6 screenshot or GIF before release. ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.6/wp_booking_calendar__hierarchy_and_capacity_placeholder_03.png' ) ); ?>" alt="<?php echo 'Booking Resource hierarchy and capacity tools'; ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Manage parent and child Booking Resources in expandable groups that stay together while searching, sorting, and changing pages.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Adjust capacity** by creating inherited child Resources or by reviewing which children become independent or are permanently deleted.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Capacity now represents the parent calendar and its child Resource calendars instead of the Maximum visitors setting.' ) ); ?></li>
				</ul>
			</div>
		</div>
	</div>
	<?php
	$obj->expand_section_end( $section_param_arr );
}

/**
 * What's New section for Booking Calendar 11.5.
 *
 * @param object $obj Welcome-page renderer.
 *
 * @return void
 */
function wpbc_welcome_section_11_5( $obj ) {
	$section_param_arr = array( 'version_num' => '11.5', 'show_expand' => !false );
	// Keep empty image slots out of the markup until final 11.5 screenshots are available.
	$image_urls        = array(
		'appointment_booking'  => '',
		'appointment_admin'    => '',
		'add_booking'          => '',
		'form_appearance'      => '',
		'compatibility'        => '',
	);

	$obj->expand_section_start( $section_param_arr );

	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section">
			<h2><?php echo 'Services and the New Appointment Booking Flow'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.5/wp_booking_calendar__services_and_appointments_2.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW Services catalogue**: Create Services with a picture, description, duration, buffers, price, status, Booking Form, and compatible Providers.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Clear Provider overview**: Search and sort Services, review assigned Providers and weekly availability, and open the relevant availability settings directly.' ) ); ?></li>
				</ul>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.5/booking_calendar__appointment_flow_01.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
				<div style="text-align: center;font-style: italic;font-size: 0.9em;">This video demonstrates features available in the Business Small and higher editions, including multiple providers, payments, and booking costs.</div>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW [booking_appointment] shortcode**: Customers choose a Service and compatible Provider before the native calendar and Booking Form load on the same page with AJAX.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; A new **Start Over** field in the Booking Form Builder lets customers restart the Appointment flow without reloading the page.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; A new **Appointments and Services Flow** template and **Weekday Start Time** field provide an Appointment-ready Form Builder starting point.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Reliable scheduling**: Service duration, buffers, and Provider-specific overrides are checked on the server before an Appointment is saved.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo 'Administration Modes and QuickStart'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.5/wp_booking_calendar__booking_modes_01.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;">

				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Choose **Classic**, **Appointments**, or **Rentals** to use familiar terminology and focused navigation without changing existing bookings, resources, availability, or page URLs.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Mode selection is stored for the active Booking Calendar owner, including supported MultiUser owner contexts.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Explicit **Appointment QuickStart** and **Rental QuickStart** actions can reuse or prepare the minimum booking page setup and remain safe to run again.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; The **mode-aware Setup Wizard** follows the selected booking profile through the relevant Service, Provider, form, availability, appearance, publish, and test-page steps.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo 'Resource-first Booking Flow'; ?> ( Pro Versions)</h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.5/wp_booking_calendar__resources_selector_01.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
								<div style="text-align: center;font-style: italic;font-size: 0.9em;">This video demonstrates features available in the Pro versions, including payments, and booking costs in BS+ versions.</div>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; The new **[booking_resource_selector] shortcode** lets visitors choose a permitted Booking Resource before its native calendar and Booking Form load on the same page.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Restrict, preselect, or optionally auto-open Resources from the shortcode popup or WordPress block, while retaining Start Over and the established availability, pricing, payment, and booking engines.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap:1%">
			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<h3><?php echo 'Appointment Administration'; ?></h3>

				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding:5px;">
					<img src="<?php echo esc_attr( $obj->section_img_url( '11.5/wp_booking_calendar__appointment_administration_3.png' ) ); ?>" style="margin:10px 0;width:98%;" />
				</div>

				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
					<?php if ( ! empty( $image_urls['appointment_admin'] ) ) { ?>
						<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
						<img src="<?php echo esc_url( $image_urls['appointment_admin'] ); ?>" alt="<?php echo 'Appointment administration'; ?>" style="margin:10px 0;width:98%;" />
					<?php } ?>
				</div>

				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW Add Appointment page**: Create an Appointment through the same Service-first flow from a focused admin canvas with contextual inspector panels.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Filter the Booking Listing by **Services and Providers** using reusable searchable multi-select controls.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Appointment details, Service and Provider snapshots, duration, buffers, and blocked time are available in administration details and supported outputs.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Providers remain existing **Booking Resources**, preserving established availability, permissions, and ownership behavior.' ) ); ?></li>
				</ul>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<h3><?php echo 'Redesigned Add Booking Page'; ?></h3>

				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;padding:5px;">
					<img src="<?php echo esc_attr( $obj->section_img_url( '11.5/wp_booking_calendar__add_booking_page_3.png' ) ); ?>" style="margin:10px 0;width:98%;" />
				</div>

				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
					<?php if ( ! empty( $image_urls['add_booking'] ) ) { ?>
						<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
						<img src="<?php echo esc_url( $image_urls['add_booking'] ); ?>" alt="<?php echo 'Redesigned Add Booking administration page'; ?>" style="margin:10px 0;width:98%;" />
					<?php } ?>
				</div>

				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Focused booking canvas**: The standard Booking Form remains in the main workspace while setup and actions move into a consistent right-side inspector.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Important actions stay visible**: Add Booking and Auto-fill Form are placed together with a concise summary of the selected Booking Resource, Booking Form, email notifications, and past-date behavior.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Temporary Date selection override**: Administrators can switch between Single day, Multiple days, and Range days immediately without reloading the page or changing saved front-end settings.' ) ); ?></li>
				</ul>

			</div>
		</div>

		<div class="wpbc_wn_section">

			<h2><?php echo 'Consistent Form Styles and Accent Colors'; ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.5/wp_booking_calendar__theme_and_accent_colors_01.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php if ( ! empty( $image_urls['form_appearance'] ) ) { ?>
					<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
					<img src="<?php echo esc_url( $image_urls['form_appearance'] ); ?>" alt="<?php echo 'Form Styles and accent colors'; ?>" style="margin:10px 0;width:98%;" />
				<?php } ?>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Choose an optional **Custom accent color** for primary buttons, secondary-button hover borders, focused fields, selected choices, navigation, and compatible time slots.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Use **Apply accent to form elements** to copy the accent into supported editable components, with global time-picker display and style controls available in Time field inspectors.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; The new **Automatic - Match Booking Form** time-slot style follows the selected Form Style while existing time-picker skins keep their own colors.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Custom button controls and unified primary, secondary, submit, and wizard styles provide consistent dimensions, borders, hover behavior, dark-theme colors, and accessible keyboard focus.' ) ); ?></li>
				</ul>
			</div>

		</div>

		<div class="wpbc_wn_section">
			<div class="wpbc_wn_col" style="flex: 1 1 100%;">
				<h3><?php echo 'Compatibility and Extensibility'; ?></h3>

				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
					<?php if ( ! empty( $image_urls['compatibility'] ) ) { ?>
						<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
						<img src="<?php echo esc_url( $image_urls['compatibility'] ); ?>" alt="<?php echo 'Booking Calendar compatibility and extensibility'; ?>" style="margin:10px 0;width:98%;" />
					<?php } ?>
				</div>

				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Existing **Booking Resources, availability, Booking Forms, pricing, payments, and bookings remain authoritative**; the Appointment experience builds on them instead of replacing them.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; Appointment information is included in supported confirmations, emails, Booking Listing details, print views, and CSV exports.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Safer customer access**: Public Timeline links are scoped to the exact authorized booking and Resource; Personal and higher editions use one-time email verification for customer booking lists.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; New filters and hooks allow commercial editions and extensions to adapt capabilities, Service and Provider catalogues, and Appointment form routing.' ) ); ?></li>
				</ul>
			</div>
		</div>
	</div>
	<?php
	$obj->expand_section_end( $section_param_arr );
}

/**
 * What's New section for Booking Calendar 11.4
 *
 * @param object $obj
 *
 * @return void
 */
function wpbc_welcome_section_11_4( $obj ) {

	$section_param_arr = array( 'version_num' => '11.4', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'New Global Booking Form Styles' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.4/booking_calendar__booking_form_styles.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added global **Booking Form Styles** with Light and Dark bordered, borderless, and soft-background presets, plus a fully configurable Custom style.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Complete appearance controls**: Customize form backgrounds, borders, spacing, text, fields, focus states, checkbox and radio controls, and buttons.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Consistent live previews**: Select and preview the same global Form Style in **Settings > Appearance / Theme** and the **Booking Form Builder**.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Unified front-end design**: Form styles now apply consistently across booking forms and supported payment buttons while preserving PayPal branding.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Two-Click Date Range Selection' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.4/booking_calendar__date_range_selection.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added two-click date-range selection in **Booking Calendar Free and higher editions**, allowing visitors to select the first and last booking dates.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Clear visual selection**: Available dates and the prospective date range are highlighted while visitors move through the calendar.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Better visitor guidance**: Added clearer instructions for completing a range and more useful feedback when it contains unavailable dates.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Faster full-day setup**: Two-click range selection is now the default when Full Day Booking mode is activated in the Setup Wizard.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap:1%">

			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Centralized Form Messages' ) ); ?></h2>

				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
					<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
					<img src="<?php echo esc_attr( $obj->section_img_url( '11.4/booking_calendar__form_messages.png' ) ); ?>" style="margin:10px 0;width:98%;" />
				</div>
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added a dedicated **Form Messages** settings page for date selection notices, validation errors, submission messages, and other visitor-facing text.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Multilingual messages**: Customize messages with **[lang=LOCALE]** language shortcodes while keeping translated plugin defaults.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Simpler settings workflow**: Edit all message groups on one page, use quick section navigation, restore defaults, and save with AJAX notifications.' ) ); ?></li>
				</ul>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Streamlined Form Builder Workflow' ) ); ?></h2>

				<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
					<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
					<img src="<?php echo esc_attr( $obj->section_img_url( '11.4/booking_calendar__form_builder_workflow.png' ) ); ?>" style="margin:10px 0;width:98%;" />
				</div>
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Modernized form configuration**: Removed legacy Booking Form settings pages and routed form configuration to the **Booking Form Builder**.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Safe legacy migration**: Existing Simple and Advanced legacy forms are imported into the Booking Form Builder during updates.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Setup Wizard improvement**: Added **Save and Continue** and limited visual highlighting to the settings relevant to the current setup step.' ) ); ?></li>
				</ul>
			</div>
		</div>

	</div>
	<?php

	$obj->expand_section_end( $section_param_arr );
}

/**
 * What's New section for Booking Calendar 11.3
 *
 * @param object $obj
 *
 * @return void
 */
function wpbc_welcome_section_11_3( $obj ) {

	$section_param_arr = array( 'version_num' => '11.3', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'New Calendar Settings Page' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.3/booking_calendar__settings_calendar_live_preview.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added a dedicated **Settings > Calendar** page with a live calendar preview and right-side configuration panels.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Days selection preview**: Configure single day, multiple days, range selection, start weekdays, and related selection rules while immediately seeing how the calendar behaves.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Changeover settings**: Configure check-in/check-out changeover days, diagonal or vertical markings, recurrent times, and changeover exceptions from the same visual interface.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Calendar legend and tooltips**: Show or hide the legend, edit legend item titles, and configure date tooltip content with instant preview updates.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'New Appearance / Theme Settings Page' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.3/booking_calendar__settings_theme_live_preview.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added a dedicated **Settings > Appearance / Theme** page for configuring the calendar skin and booking form visual style.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Real booking form preview**: Preview the real calendar and booking form using selected resources, month count, custom forms, and preview modes.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Theme controls**: Switch between light and dark booking form themes, choose calendar skins, configure time picker appearance, and review the result before saving.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Cleaner settings experience**: Legacy Appearance / Color Theme settings were replaced with a clearer visual workflow.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap:1%">

			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Setup Wizard Improvements' ) ); ?></h2>

				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
<!--				<img src="--><?php //echo esc_attr( $obj->section_img_url( '11.3/booking_calendar__setup_wizard_calendar_flow.png' ) ); ?><!--" style="margin:10px 0;width:98%;" />-->

				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improvement**: Setup Wizard steps now open the new Calendar and Appearance / Theme settings pages instead of older settings screens.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Smarter changeover setup**: Changeover workflows now include a dedicated Changeover Days step and continue through Date Availability, Color Theme, Publish, and Booking Listing.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Better Setup Bar positioning**: The floating Setup Bar moves to a better default top position on visual settings pages, while preserving any user-dragged position.' ) ); ?></li>
				</ul>
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Resources and Admin Workflow' ) ); ?></h2>

				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
<!--				<img src="--><?php //echo esc_attr( $obj->section_img_url( '11.3/booking_calendar__resources_capacity_rules.png' ) ); ?><!--" style="margin:10px 0;width:98%;" />-->

				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Moved capacity-related settings to **Resources > Capacity Rules**, keeping booking quantity and pending-day rules closer to resource configuration.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improvement**: Added a shared top path/status line across Booking Calendar admin pages for clearer navigation.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improvement**: Admin left sidebar and full-screen mode preferences are now saved per user, while special setup and builder workflows can still enforce their required layout.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fixes**: Improved Calendar preview saving, changeover rendering, legend refresh, tooltip settings, Setup Wizard routing, and Booking Listing email toggle persistence.' ) ); ?></li>
				</ul>
			</div>
		</div>

	</div>

	<?php

	$obj->expand_section_end( $section_param_arr );
}

/**
 * What's New section for Booking Calendar 11.2
 *
 * @param object $obj
 *
 * @return void
 */
function wpbc_welcome_section_11_2( $obj ) {


	$section_param_arr = array( 'version_num' => '11.2', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Redesigned Setup Wizard' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.2/booking_calendar__setup_wizard__floating_setup_bar.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Redesigned the initial **Setup Wizard** with a floating **Setup Bar** that guides users through configuration directly on the relevant Booking Calendar admin pages.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Step-by-step setup flow**: After choosing the booking type, the wizard opens the exact settings pages needed for form setup, date selection, availability, working time, color theme, and publishing.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Context-aware guidance**: The Setup Bar shows the current step, progress, Back / Continue / Finish controls, and clear instructions for what should be configured on each page.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Smarter page assistance**: Setup steps can automatically open, scroll to, and highlight the related settings section.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Floating Setup Bar' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.2/booking_calendar__setup_wizard__move_setup_bar.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added a floating **Setup Bar** available across Booking Calendar admin pages during setup.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Save-aware workflow**: Steps that require saving now keep the Continue button disabled until changes are saved.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Flexible positioning**: The bar can be collapsed, moved by drag and drop, reset to its default position, and automatically shifted away from right-side settings panels.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Reliable completion**: Finishing or skipping setup now correctly hides the Setup Bar across all Booking Calendar admin pages.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Front-End Booking Form Popup' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.2/booking_calendar__open_popup.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added front-end popup support for booking forms using shortcode parameters.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Popup booking form shortcode**: Use **[booking resource_id=1 popup=1]** to show a button that opens the booking form in a modal window.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Dedicated alias shortcode**: Added **[booking_popup]** as a shortcut for popup booking forms.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Customizable popup display**: Configure popup button text, popup title, custom CSS classes, modal class, and popup size.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Automatic assets loading**: Required popup JavaScript and CSS are loaded automatically on front-end pages.' ) ); ?></li>
				</ul>
			</div>
		</div>

		<div class="wpbc_wn_section" style="gap:1%">

			<div class="wpbc_wn_col" style="flex: 1 1 48%;">
				<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Time Slots Availability Improvements' ) ); ?></h2>

				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improvement**: Improved the **Create Booking for Selection** workflow in the Time Slots Availability popup.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **More reliable popup handoff**: The Add Booking popup is now validated before the Time Slots popup closes, preventing cases where no booking form appeared.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Better multi-date selections**: Dragged multi-date time intervals are now handled as explicit admin-selected time overrides during availability validation.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Cleaner JavaScript**: Fixed deprecated jQuery warnings in the Time Slots Availability popup.' ) ); ?></li>
				</ul>
			</div>

			<div class="wpbc_wn_col"  style="flex: 1 1 48%;">
				<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Reliability and Sync Improvements' ) ); ?></h2>

				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fix**: Fixed a PHP 8+ fatal error on the Form Builder page when malformed legacy custom form data was stored incorrectly.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fix**: Improved Form Options Costs parsing for selectbox fields with quoted defaults. Available in Business Medium or higher.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fix**: Add Booking now correctly loads the default custom booking form assigned to the selected booking resource. Available in Business Medium or higher.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fix**: Fixed Early / Late Booking discount calculation so fixed form option costs are not incorrectly reduced to zero.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added the **Append extra day after imported checkout day** option for **.ics** import sync rules.' ) ); ?></li>
				</ul>
			</div>
		</div>

	</div>

	<?php

	$obj->expand_section_end( $section_param_arr );
}

/**
 * What's New section for Booking Calendar 11.1
 *
 * @param object $obj
 *
 * @return void
 */
function wpbc_welcome_section_11_1( $obj ) {


	$section_param_arr = array( 'version_num' => '11.1', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );
	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>

	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Working Time' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.1/wp_booking_calendar_11_1_working_time_01.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added **Working Time** settings to **Booking Calendar > Availability > General Availability**, allowing administrators to restrict time-based bookings to specific working hours.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Designed for time-based booking forms**: Working Time applies to booking forms that use **rangetime**, **start/end time**, or **start/duration time** fields.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Flexible schedule control**: Define default working hours for each weekday, then optionally set custom working time rules for specific booking resources.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Clear availability timeline**: Time outside working hours is shown in **Time Slots Availability** as read-only unavailable time, with links back to the related Working Time settings.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Cleaner front-end calendar display**: Dates limited only by Working Time keep their tooltip information, while the calendar avoids showing partial-booking dots when there are no real bookings or manually blocked time slots.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Better editing workflow**: When opening Working Time settings from the Time Slots Availability timeline, the General Availability page automatically expands and scrolls to the Working Time section.' ) ); ?></li>
				</ul>
			</div>
		</div>

	</div>
	<?php

	$obj->expand_section_end( $section_param_arr );
}

/**
 * What's New section for Booking Calendar 11.0
 *
 * @param object $obj
 *
 * @return void
 */
function wpbc_welcome_section_11_0( $obj ) {


	$section_param_arr = array( 'version_num' => '11.0', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );
 	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Time Slots Availability' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.0/wp_booking_calendar__availability__time_slots_01.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
<!--				<img src="--><?php //echo esc_attr( $obj->section_img_url( '11.0/wp_booking_calendar__availability__time_slots_02.png' ) ); ?><!--" style="margin:10px 0;width:98%;" />-->
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added the **Time Slots Availability** page under **Booking Calendar > Availability**, allowing administrators to define unavailable time intervals for specific booking resources and date ranges.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Interactive timeline selection**: Select one or many days directly in the timeline, adjust start and end time, then block or unblock the selected interval.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Clear availability states**: The timeline now shows available, booked, unavailable, and full-day unavailable states in one place.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Finer control**: Work with visible time range controls, date range navigation arrows, and slot steps down to **5 minutes**.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Better long-range editing**: Sticky timeline headers and progress indicators make loading, blocking, unblocking, and saving easier to follow.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Set Times Availability Popup' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.0/wp_booking_calendar_11_0_set_times_availability_popup.png' ) ); ?>" style="margin:10px 0;width:98%;" />

			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added a reusable **Set Times Availability** popup to the Booking Listing page, so unavailable time intervals can be managed without leaving the bookings workflow.' ) ); ?></li>
					<li><img src="<?php echo esc_attr( $obj->section_img_url( '11.0/wp_booking_calendar__add_booking _from__timeslots__availability_01.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
						<?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Create bookings from selected intervals**: Start a new booking directly from the selected time interval inside the Time Slots Availability popup.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Works across multiple days**: Select, block, unblock, and review unavailable intervals across a date range with booked and unavailable states visible.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Unavailable full-day reasons**: The popup can show days blocked by Days Availability, Season Availability, unavailable weekdays, unavailable time from current time, and limit available days from today settings.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Quick rule links**: Full-day unavailable timeline bars can link to the related availability settings page, helping administrators identify and adjust the rule that made a date unavailable.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Faster Add Booking Popup' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.0/wp_booking_calendar_11_0_add_booking_popup.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added a faster **Add Booking** popup to the Booking Listing and Timeline pages, so users can create bookings without leaving the current view.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Prefilled from the timeline**: Selected booking resource, date, start time, and end time are passed into the popup when creating a booking from a selected interval.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Choose the right form in place**: Select the booking resource and custom booking form directly inside the popup.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Edit in the same workflow**: Existing bookings can be opened in the popup, with a direct link to edit the selected booking form when needed.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improved navigation**: The Add Booking page is now available under the Bookings section, and Booking Listing and Timeline include a clearer **New booking** quick-action button.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'General Availability Settings' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '11.0/wp_booking_calendar_11_0_general_availability_settings_01.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added a **General Availability** settings page for defining global front-end availability rules across all calendars and booking resources.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Live calendar preview**: Review unavailable weekdays, availability limits from the current date, unavailable time from current time, and booking buffer effects before saving.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fast settings workflow**: Save changes with AJAX, reset preview controls to defaults, and continue working in the same page layout.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Consistent admin design**: Uses the shared right-side palette layout from the Availability pages and setup wizard interfaces.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Availability Accuracy and Reliability Fixes' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fix**: Fixed calendar booking status detection, improving how the front-end calendar reads approved and pending booking statuses for capacity-based resources, including parent/child resources and change-over dates.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fix**: Fixed availability calculation for Booking Form Builder forms with time-slot fields, so dates are marked as fully unavailable when all booking form time slots are already booked. (10.15.8.2)' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Fix**: Fixed a fatal error on some hosts by reading the local PRO **meta.json** file directly instead of using WordPress FTP filesystem access.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improvement**: Front-end booking form calendars should now reflect real availability more clearly across booked, pending, blocked, and change-over dates.' ) ); ?></li>
				</ul>
			</div>
		</div>

	</div>
	<?php

	$obj->expand_section_end( $section_param_arr );
}

function wpbc_welcome_section_10_15( $obj ) {


	$section_param_arr = array( 'version_num' => '10.15', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );

	// $obj->asset_path = 'http://beta/assets/'; // TODO: comment this in production.
	?>
	<div class="wpbc_wn_container">

		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'New Drag & Drop Booking Form Builder' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wp_booking_calendar__form_builder_overview_02.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Introduced the new **Drag & Drop Booking Form Builder** for visually creating booking forms without manually editing form code.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Build forms visually**: Drag fields into the canvas, arrange the layout, and see the result instantly in the live preview.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Faster and easier workflow**: Create modern booking forms without working with complex manual shortcodes.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Available in all versions**: Booking Calendar now supports **multiple custom booking form configurations** in all versions, including the Free version.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Create Booking Forms, Contact Forms, and Inquiry Forms' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;margin: 0 1% 0 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wp_booking_calendar_10_15_contact_inquiry_forms_05.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;margin: 0 0 0 1%;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wp_booking_calendar_10_15_contact_form_preview_01.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **NEW**: Added support for **Contact Forms / Inquiry Forms / Request Forms** — the calendar is now optional.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Use Booking Calendar as a contact form alternative**: Create forms without booking dates and manage all submissions inside Booking Calendar.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Ready-to-use templates**: Start faster with predefined templates for booking, contact, and inquiry forms.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Flexible start**: Create a form from a template or begin with a blank canvas for full control.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Powerful Visual Layout Builder' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wp_booking_calendar__form_builder_02.gif' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Drag & drop fields** from the Fields palette directly into the form canvas.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Live visual preview** while building and editing the form.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Rows and columns layout** for clean and structured form designs.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Nested sections** (up to 5 levels) for advanced multi-row and multi-column layouts.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Ready section layouts** with 1, 2, 3, or 4 columns.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Column resizing with visual resizers** for precise control of layout widths.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Multi-page forms** for creating step-by-step wizard-style booking forms.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Drag & drop sorting of sections** plus **Move Up / Move Down controls** for faster layout management.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Smart Editing and Form Controls' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;margin: 0 1% 0 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wp_booking_calendar_10_15_sidebar_inspector_02.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;margin: 0 0 0 1%;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wp_booking_calendar_10_15_field_limits_02.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Right sidebar inspector**: Easily edit field and section settings in a clear visual interface.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Field usage limits**: The Builder automatically prevents adding one-time fields, such as the Calendar field, more than once.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Responsive-friendly column width control** with layout protection for more stable form structure.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improved visual editing controls** for easier field, section, and layout management directly inside the canvas.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Better Form Management and Reuse' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wpbc_11_0_form_management_01.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Predefined templates:** Start building your new booking form with ready-made templates.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Save and restore complete form layouts** including pages, sections, columns, and fields.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Duplicate existing form configurations** to create similar forms much faster.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Save As workflow**: Create a new form based on an existing layout and settings.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Flexible form configuration management** for creating, saving, loading, organizing, and previewing custom forms.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Form details management**: Set a custom form title, slug, description, and image.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Media library integration** for selecting a custom image for each form configuration.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Preview, Import, and Flexible Workflow' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;margin: 0 1% 0 0;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wpbc_11_0_preview_page_01.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 48%;margin: 0 0 0 1%;">
				<?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.15/wp_booking_calendar_10_15_advanced_mode.png' ) ); ?>" style="margin:10px 0;width:98%;" />
			</div>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Preview page / live front-end preview**: Test how the form looks and works before publishing it on your website.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Import existing legacy booking forms** into the new Builder for easier transition to the visual workflow.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Builder mode and Advanced Form mode**: Work visually or keep manual form configuration when needed.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Blank form creation in Builder mode** lets you start new forms immediately in the visual editor.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Section presets** help you insert commonly used layout structures faster.' ) ); ?></li>
				</ul>
			</div>
		</div>


		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Important Note About the Beta Builder' ) ); ?></h2>

			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **This feature is currently in Beta** and can still be disabled at any time.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; To return to the previous legacy booking form configuration, go to **Form Builder > Settings** in the right sidebar and disable the **"Drag & Drop Form Builder"** option.' ) ); ?></li>
				</ul>
			</div>
		</div>

	</div>
	<?php

	$obj->expand_section_end( $section_param_arr );
}

function wpbc_welcome_section_10_14( $obj ){

	$section_param_arr = array( 'version_num' => '10.14', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );


	//   $obj->asset_path = 'http://beta/assets/';	// TODO: 2024-06-01 comment this


	// <editor-fold     defaultstate="collapsed"                        desc=" = F R E E = "  >
	// -----------------------------------------------------------------------------------------------------------------
	//  = F R E E =
	// -----------------------------------------------------------------------------------------------------------------
	?>
	<div class="wpbc_wn_container">
		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Control start and end dates for booking and availability' ) ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				 <?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.14/wp_booking_calendar_elementor_advanced_01.png' ) ); ?>" style="margin:10px 0;width:98%;" />
				<span><span style="font-size: 0.9em;font-style: italic;"><?php //echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Available in the  Booking Calendar Business Small or higher versions' ) ); ?></span></span>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Control which dates are shown!**: You can now control which dates are shown in the Booking Calendar by using two new shortcode parameters: **[booking resource_id=1 calendar_dates_start=\'2025-01-01\' calendar_dates_end=\'2025-12-31\']**' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **New**:  Ability to **set the start and end dates for the calendar** using shortcode parameters. Example: [booking resource_id=1 calendar_dates_start=\'2025-01-01\' calendar_dates_end=\'2025-12-31\' startmonth=\'2025-3\']' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **New**:  If startmonth is omitted, the calendar will now automatically use the month from calendar_dates_start as the initial display month.  Example: [booking resource_id=1 calendar_dates_start=\'2025-01-01\' calendar_dates_end=\'2025-12-31\']' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **New**:  New: You can now **allow users to submit bookings for past dates**, as long as those dates are within the visible range set by calendar_dates_start and calendar_dates_end in the shortcode. Useful for administrative or backdated bookings. Shortcode Example: [booking resource_id=1 calendar_dates_start=\'2025-01-01\' calendar_dates_end=\'2025-12-31\']' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **New**:  Elementor native supports of these parameters calendar_dates_start=\'2025-01-01\' calendar_dates_end=\'2025-12-31\' in Advanced section.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improvement**: When calendar_dates_start and calendar_dates_end are defined in the shortcode, the system skips checking availability from today, and instead starts from the defined calendar_dates_start.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Improvement**: To **enable the new Smart Phone Validation** feature introduced in the previous update, go to: WP Booking Calendar > Settings > Booking Form > Form Options and enable the "Smart Phone Validation" option. It is disabled by default.' ) ); ?></li>
				</ul>
			</div>
		</div>
	</div>
	<?php

	$obj->expand_section_end( $section_param_arr );
}

function wpbc_welcome_section_10_13( $obj ){

	$section_param_arr = array( 'version_num' => '10.13', 'show_expand' => true );

	$obj->expand_section_start( $section_param_arr );


	//   $obj->asset_path = 'http://beta/assets/';	// TODO: 2024-06-01 comment this


	// <editor-fold     defaultstate="collapsed"                        desc=" = F R E E = "  >
	// -----------------------------------------------------------------------------------------------------------------
	//  = F R E E =
	// -----------------------------------------------------------------------------------------------------------------
	?>
	<div class="wpbc_wn_container">
		<div class="wpbc_wn_section">
			<h2><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Smarter Bookings, Elementor Integration and Cleaner Interface' ) ); ?></h2>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<h3><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '**Booking Calendar meets Elementor!**' ) ); ?></h3>
				 <?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.13/wp_booking_calendar_elementor_01.png' ) ); ?>" style="margin:10px 0;width:98%;" />
				<span><span style="font-size: 0.9em;font-style: italic;"><?php //echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Available in the  Booking Calendar Business Small or higher versions' ) ); ?></span></span>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Full Elementor Support!**: Design and customize your booking forms directly inside the Elementor editor—with real-time form previews and a built-in skin selector. No more shortcode guesswork—just drag, configure, and save!' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Calendar Preloader:** We’ve added a smooth-loading preloader bar that prevents layout jumps on slower connections, ensuring a polished experience for your visitors.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **New Booking Form Template – Service Selection Wizard (Pro):** Perfect for appointment-based bookings: this template features a left-side service selector with a streamlined date/time step for faster, easier bookings.' ) ); ?></li>
				</ul>
			</div>
		</div>
		<hr class="wpbc_hr_dots"><?php // ---------------------------------------------------------------------- ?>
		<div class="wpbc_wn_section">
			<div class="wpbc_wn_col" style="flex: 1 1 45%;margin: 10px 0;">
				<h3><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '**Cleaner & More Intuitive Interface**' ) ); ?></h3>
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Updated Sidebar Navigation:** All plugin menus now live in a single, collapsible sidebar—easier to navigate and quicker to access.' ) ); ?></li>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Visual Polish & UX Tweaks:** We’ve made subtle design upgrades across the board: improved calendar styling, better visual hierarchy, smarter warnings (e.g., duplicate calendar IDs), and more compact menu visuals in compact mode.' ) ); ?></li>
				</ul>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0px 0;">
				 <?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.13/vertical_menu_01.png' ) ); ?>" style="margin:10px 0;width:98%;" />
				<span><span style="font-size: 0.9em;font-style: italic;"><?php //echo wp_kses_post( wpbc_replace_to_strong_symbols( 'Available in the  Booking Calendar Business Small or higher versions' ) ); ?></span></span>
			</div>
		</div>
		<hr class="wpbc_hr_dots"><?php // ---------------------------------------------------------------------- ?>
		<div class="wpbc_wn_section">
			<div class="wpbc_wn_col" style="flex: 1 1 45%;margin: 10px 0;">
				<h3><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '**Smart Phone Validation**' ) ); ?></h3>
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull; **Auto-Detect & Format Phone Fields:** Phone fields now automatically detect and format numbers based on the user’s input and locale. Start typing +1 and the field instantly formats to +1 000 000 0000 (USA); type +34 for Spain and get +34 000 000 0000.' ) ); ?></li>
				</ul>
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 50%;margin: 0px 0;">
				 <?php // phpcs:ignore PluginCheck.CodeAnalysis.ImageFunctions.NonEnqueuedImage ?>
				<img src="<?php echo esc_attr( $obj->section_img_url( '10.13/phone_validattion_01.png' ) ); ?>" style="margin:10px auto;max-width:600px;" />
			</div>
			<div class="wpbc_wn_col" style="flex: 1 1 100%;margin: 0;">
				<ul>
					<li><?php echo wp_kses_post( wpbc_replace_to_strong_symbols( '&bull;  **Built-In Intelligence – No Setup Required** We intelligently detect phone fields by name (e.g., “phone”, “fone”, “tel”, “mobile”, “telefono”, etc.) and apply the right mask and placeholder automatically—no third-party APIs needed. Only valid digits are allowed; unsupported characters are blocked instantly.' ) ); ?></li>
				</ul>
			</div>
		</div>

	</div>
	<?php

	$obj->expand_section_end( $section_param_arr );
}
