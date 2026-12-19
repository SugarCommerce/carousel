<?php
/**
 * A row of cards that scrolls sideways.
 *
 * @package     SugarCommerce\Carousel
 * @copyright   Copyright (c) 2026, ArrayPress Limited
 * @license     GPL-2.0-or-later
 * @since       1.0.0
 */

declare( strict_types=1 );

namespace SugarCommerce\Carousel;

use SugarCommerce\Plugin\Assets;
use WP_HTML_Tag_Processor;

/**
 * Any list of cards made a carousel: one row that scrolls sideways,
 * snapping to each card, with arrows, dots and autoplay if asked for.
 *
 *     echo Carousel::wrap( $list_html, [
 *         'slide'   => 'wp-block-post',
 *         'columns' => 4,
 *         'arrows'  => 'top',
 *         'labels'  => [ 'region' => __( 'Products', 'my-plugin' ) ],
 *     ] );
 *
 * The list stays what it was -- a Query Loop's, a block's cards -- and is
 * made the track: its first element scrolls with the browser's own scroll
 * snapping, so without the script it is still a row a finger, a trackpad
 * or the keyboard scrolls. The script (`assets/js/carousel.js`, a script
 * module on the Interactivity API) adds the arrows, which move on by as
 * many cards as show, the dots, autoplay, and the region's name from the
 * heading just before it.
 *
 * The stylesheet does the work -- the track, the snapping, how many show
 * by the row's own width, the arrows' and dots' places, right to left,
 * less motion -- and the look is at `:where()` specificity, in the
 * theme's colours through its presets, so a theme restyles a button or a
 * dot with a rule of its own and no fight. Its variables
 * (`--sugarcommerce-carousel-*`) are the easy way.
 *
 * @since 1.0.0
 */
final class Carousel {

	/**
	 * Where the arrows go.
	 *
	 * @since 1.0.0
	 */
	public const array ARROWS = [ 'top', 'sides', 'none' ];

	/**
	 * The Interactivity API store the markup names.
	 *
	 * @since 1.0.0
	 */
	public const string STORE = 'sugarcommerce/carousel';

	/**
	 * How long autoplay waits on each step, in milliseconds.
	 *
	 * @since 1.0.0
	 */
	public const int INTERVAL = 5000;

	/**
	 * The script module's id and the stylesheet's handle for this copy.
	 *
	 * Derived from the namespace, so two plugins each bundling a prefixed
	 * copy register two (sugarcommerce/plugin's Assets::handle()).
	 *
	 * @return string `sugarcommerce-carousel` unprefixed.
	 * @since 1.0.0
	 */
	public static function handle(): string {
		return Assets::handle( __NAMESPACE__, 'carousel' );
	}

	/**
	 * Register the script module and the stylesheet. Called by wrap() and
	 * enqueue(); call it on `init` to hand the stylesheet to a block with
	 * `wp_enqueue_block_style()` first, or to list the module for a router.
	 *
	 * @return void
	 * @since 1.0.0
	 */
	public static function register(): void {
		$handle = self::handle();

		if ( ! wp_style_is( $handle, 'registered' ) ) {
			Assets::register_style( $handle, __FILE__, 'css/carousel.css' );
			wp_style_add_data( $handle, 'path', (string) Assets::path( __FILE__, 'css/carousel.css' ) );
		}

		$url = Assets::url( __FILE__, 'js/carousel.js' );

		if ( null !== $url && function_exists( 'wp_register_script_module' ) ) {
			wp_register_script_module( $handle, $url, [ '@wordpress/interactivity' ], self::version() );
		}
	}

	/**
	 * Load the stylesheet: wrap() does, and so does a screen that draws a
	 * carousel by script, such as a block editor's preview.
	 *
	 * @return void
	 * @since 1.0.0
	 */
	public static function enqueue_style(): void {
		self::register();
		wp_enqueue_style( self::handle() );
	}

	/**
	 * The stylesheet's file and address, for wp_enqueue_block_style(): the
	 * block's styles then carry it only on a page that has the block.
	 *
	 * @return array{handle: string, src: string, path: string, ver: string}
	 * @since 1.0.0
	 */
	public static function block_style(): array {
		return [
			'handle' => self::handle(),
			'src'    => (string) Assets::url( __FILE__, 'css/carousel.css' ),
			'path'   => (string) Assets::path( __FILE__, 'css/carousel.css' ),
			'ver'    => self::version(),
		];
	}

	/**
	 * A list of cards, made a carousel.
	 *
	 * @param string               $cards The list: its first element is the track, and the
	 *                                   cards are the elements in it with the `slide` class.
	 *                                   Escaped where it was drawn.
	 * @param array<string, mixed> $args {
	 *     @type string               $slide    The class each card has. Required.
	 *     @type int                  $columns  How many show at once on a wide screen, 1 to 8.
	 *                                          Default 4.
	 *     @type bool                 $single   One card at a time, the row's whole width at
	 *                                          every size, none of the next peeking in: a
	 *                                          gallery, a book's pages. Sets `columns` to 1.
	 *                                          Default false.
	 *     @type string               $arrows   `top`, `sides` or `none`. Default `top`.
	 *     @type bool                 $dots     A dot for each card. Default false.
	 *     @type bool                 $counter  Where it is in words ("2 of 14") under the row,
	 *                                          for one card at a time with too many for dots.
	 *                                          Default false.
	 *     @type bool                 $autoplay A step every few seconds, with a button to
	 *                                          stop it. Default false.
	 *     @type int                  $interval Autoplay's wait, in milliseconds. Default 5000.
	 *     @type string               $gap      The space between cards, as CSS; '' for the
	 *                                          theme's block gap.
	 *     @type string|string[]      $class    More classes for the carousel.
	 *     @type string               $id       Its id; made unique when not given.
	 *     @type array<string,string> $labels   Its words: `region`, `carousel`, `previous`,
	 *                                          `next`, `dots`, `dot` (`%1$d` of `%2$d`),
	 *                                          `slide`, `position` (`%1$d` of `%2$d`),
	 *                                          `counter` (`%1$d` of `%2$d`), `pause`, `play`.
	 *     @type array<string,string> $icons    Markup for `previous`, `next`, `play` and
	 *                                          `pause`, printed as given; a plain chevron,
	 *                                          triangle and bars otherwise.
	 * }
	 *
	 * @return string The carousel; the list as it was without a `slide` class.
	 * @since 1.0.0
	 */
	public static function wrap( string $cards, array $args ): string {
		$slide = trim( (string) ( $args['slide'] ?? '' ) );

		if ( '' === $slide || '' === trim( $cards ) ) {
			return $cards;
		}

		$args   = self::args( $args );
		$id     = '' !== $args['id'] ? $args['id'] : wp_unique_id( 'sugarcommerce-carousel-' );
		$labels = $args['labels'];
		$count  = self::count( $cards, $slide );
		$track  = self::track( $cards, $slide, $id . '-track', $count, $labels );

		self::register();
		wp_enqueue_style( self::handle() );
		wp_enqueue_script_module( self::handle() );
		self::state();

		$html = self::markup( $id, $track, $count, $args );

		/**
		 * Filter a carousel's markup.
		 *
		 * @param string               $html The carousel.
		 * @param array<string, mixed> $args Its arguments, checked.
		 *
		 * @since 1.0.0
		 */
		return (string) apply_filters( 'sugarcommerce_carousel_html', $html, $args + [ 'count' => $count ] );
	}

	/**
	 * The arguments, each one checked, with the words and icons there are.
	 *
	 * @param array<string, mixed> $args What wrap() was given.
	 *
	 * @return array{slide: string, columns: int, single: bool, arrows: string, dots: bool, counter: bool, autoplay: bool, interval: int, gap: string, class: string[], id: string, labels: array<string, string>, icons: array<string, string>}
	 * @since 1.0.0
	 */
	public static function args( array $args ): array {
		$arrows = (string) ( $args['arrows'] ?? '' );
		$class  = $args['class'] ?? [];
		$class  = is_array( $class ) ? $class : preg_split( '/\s+/', (string) $class );

		$single = ! empty( $args['single'] );

		return [
			'slide'    => trim( (string) ( $args['slide'] ?? '' ) ),
			'columns'  => $single ? 1 : max( 1, min( 8, (int) ( $args['columns'] ?? 4 ) ) ),
			'single'   => $single,
			'arrows'   => in_array( $arrows, self::ARROWS, true ) ? $arrows : self::ARROWS[0],
			'dots'     => ! empty( $args['dots'] ),
			'counter'  => ! empty( $args['counter'] ),
			'autoplay' => ! empty( $args['autoplay'] ),
			'interval' => max( 2000, (int) ( $args['interval'] ?? self::INTERVAL ) ),
			'gap'      => self::css_value( (string) ( $args['gap'] ?? '' ) ),
			'class'    => array_values( array_filter( array_map( 'sanitize_html_class', array_map( 'strval', (array) $class ) ) ) ),
			'id'       => sanitize_html_class( (string) ( $args['id'] ?? '' ) ),
			'labels'   => array_merge( self::labels(), array_map( 'strval', array_filter( (array) ( $args['labels'] ?? [] ), 'is_scalar' ) ) ),
			'icons'    => array_merge( self::icons(), array_map( 'strval', array_filter( (array) ( $args['icons'] ?? [] ), 'is_scalar' ) ) ),
		];
	}

	/**
	 * A block's spacing as the space between cards: what a block saves as
	 * its `blockGap` style made CSS -- a preset's custom property, or a
	 * length -- and nothing that could close the rule. Its twin for the
	 * editor is `gapOf()` in assets/js/editor.js.
	 *
	 * @param mixed $gap The `blockGap` style: a value, or one per side.
	 *
	 * @return string '' for none.
	 * @since 1.0.0
	 */
	public static function gap( mixed $gap ): string {
		if ( is_array( $gap ) ) {
			$gap = $gap['left'] ?? $gap['top'] ?? '';
		}

		$value = is_scalar( $gap ) ? trim( (string) $gap ) : '';

		if ( 1 === preg_match( '/^var:preset\|spacing\|([a-z0-9-]+)$/i', $value, $match ) ) {
			return 'var(--wp--preset--spacing--' . $match[1] . ')';
		}

		return 1 === preg_match( '/^[a-z0-9.%()\s,+*\/-]+$/i', $value ) ? $value : '';
	}

	/**
	 * The words a carousel says unless it is given its own.
	 *
	 * @return array<string, string>
	 * @since 1.0.0
	 */
	public static function labels(): array {
		return [
			'region'   => __( 'Carousel', 'sugarcommerce' ),
			/* translators: What a screen reader calls the region: "Products, carousel". */
			'carousel' => __( 'carousel', 'sugarcommerce' ),
			'previous' => __( 'Previous', 'sugarcommerce' ),
			'next'     => __( 'Next', 'sugarcommerce' ),
			'dots'     => __( 'Choose where to scroll to', 'sugarcommerce' ),
			/* translators: 1: a card's place in the row, 2: how many there are. "Go to 3 of 8". */
			'dot'      => __( 'Go to %1$d of %2$d', 'sugarcommerce' ),
			/* translators: What a screen reader calls each card. */
			'slide'    => __( 'slide', 'sugarcommerce' ),
			/* translators: 1: a card's place in the row, 2: how many there are. "3 of 8". */
			'position' => __( '%1$d of %2$d', 'sugarcommerce' ),
			/* translators: Under the row: 1: the card showing, 2: how many there are. "3 of 8". */
			'counter'  => __( '%1$d of %2$d', 'sugarcommerce' ),
			'pause'    => __( 'Stop moving', 'sugarcommerce' ),
			'play'     => __( 'Start moving', 'sugarcommerce' ),
		];
	}

	/**
	 * The Interactivity API context the carousel starts with: where the
	 * row is before the script has measured it, and autoplay's words.
	 *
	 * @param int                  $count   How many cards.
	 * @param array<string, mixed> $args    The arguments, checked (args()).
	 *
	 * @return array<string, mixed>
	 * @since 1.0.0
	 */
	public static function context( int $count, array $args ): array {
		$columns  = (int) ( $args['columns'] ?? 1 );
		$autoplay = ! empty( $args['autoplay'] );

		return [
			'ready'    => false,
			'atStart'  => true,
			'atEnd'    => $count <= $columns,
			'first'    => 0,
			'visible'  => min( $count, $columns ),
			'count'    => $count,
			'autoplay' => $autoplay,
			'playing'  => $autoplay,
			'held'     => false,
			'away'     => false,
			'interval' => (int) ( $args['interval'] ?? self::INTERVAL ),
			'labels'   => [
				'pause' => (string) ( $args['labels']['pause'] ?? '' ),
				'play'  => (string) ( $args['labels']['play'] ?? '' ),
				'counter' => (string) ( $args['labels']['counter'] ?? '' ),
			],
		];
	}

	/**
	 * The carousel's own properties: how many show, and the gap.
	 *
	 * @param array<string, mixed> $args The arguments, checked (args()).
	 *
	 * @return string An inline style.
	 * @since 1.0.0
	 */
	public static function style( array $args ): string {
		$gap = (string) ( $args['gap'] ?? '' );

		return '--sugarcommerce-carousel-columns:' . (int) ( $args['columns'] ?? 1 ) . ';' . ( '' !== $gap ? '--sugarcommerce-carousel-gap:' . $gap . ';' : '' );
	}

	/**
	 * The carousel around its track.
	 *
	 * @param string               $id    Its id.
	 * @param string               $track The track, made.
	 * @param int                  $count How many cards.
	 * @param array<string, mixed> $args  The arguments, checked.
	 *
	 * @return string
	 * @since 1.0.0
	 */
	private static function markup( string $id, string $track, int $count, array $args ): string {
		$labels   = $args['labels'];
		$icons    = $args['icons'];
		$track_id = $id . '-track';
		$context  = self::context( $count, $args );
		$classes  = array_merge(
			[ 'sugarcommerce-carousel', 'sugarcommerce-carousel--arrows-' . $args['arrows'] ],
			$args['single'] ? [ 'is-single' ] : [],
			$args['dots'] ? [ 'has-dots' ] : [],
			$args['counter'] ? [ 'has-counter' ] : [],
			$args['autoplay'] ? [ 'has-autoplay' ] : [],
			$args['class']
		);

		$nav = '';

		if ( 'none' !== $args['arrows'] ) {
			$nav = sprintf(
				'<div class="sugarcommerce-carousel__nav">' .
				'<button type="button" class="sugarcommerce-carousel__button sugarcommerce-carousel__prev" aria-label="%1$s" aria-controls="%2$s" aria-disabled="true" data-wp-bind--aria-disabled="context.atStart" data-wp-on--click="actions.prev">%3$s</button>' .
				'<button type="button" class="sugarcommerce-carousel__button sugarcommerce-carousel__next" aria-label="%4$s" aria-controls="%2$s" aria-disabled="%5$s" data-wp-bind--aria-disabled="context.atEnd" data-wp-on--click="actions.next">%6$s</button>' .
				'</div>',
				esc_attr( $labels['previous'] ),
				esc_attr( $track_id ),
				$icons['previous'],
				esc_attr( $labels['next'] ),
				$context['atEnd'] ? 'true' : 'false',
				$icons['next']
			);
		}

		$foot = '';

		if ( $args['dots'] || $args['counter'] || $args['autoplay'] ) {
			$play = '';

			if ( $args['autoplay'] ) {
				$play = sprintf(
					'<button type="button" class="sugarcommerce-carousel__button sugarcommerce-carousel__play" aria-controls="%1$s" aria-label="%2$s" data-wp-bind--aria-label="state.playLabel" data-wp-class--is-playing="context.playing" data-wp-on--click="actions.toggle"><span class="sugarcommerce-carousel__pause-icon">%3$s</span><span class="sugarcommerce-carousel__play-icon">%4$s</span></button>',
					esc_attr( $track_id ),
					esc_attr( $labels['pause'] ),
					$icons['pause'],
					$icons['play']
				);
			}

			$dots = '';

			if ( $args['dots'] ) {
				for ( $dot = 0; $dot < $count; $dot++ ) {
					$dots .= sprintf(
						'<button type="button" class="sugarcommerce-carousel__dot" aria-controls="%1$s" aria-label="%2$s" data-wp-context="%3$s" data-wp-bind--aria-current="state.dotCurrent" data-wp-bind--hidden="state.dotHidden" data-wp-on--click="actions.go"></button>',
						esc_attr( $track_id ),
						esc_attr( sprintf( $labels['dot'], $dot + 1, $count ) ),
						esc_attr( (string) wp_json_encode( [ 'dot' => $dot ] ) )
					);
				}

				$dots = sprintf( '<div class="sugarcommerce-carousel__dots" role="group" aria-label="%1$s">%2$s</div>', esc_attr( $labels['dots'] ), $dots );
			}

			$where = '';

			if ( $args['counter'] ) {
				$where = sprintf(
					'<p class="sugarcommerce-carousel__counter" aria-live="polite" data-wp-text="state.counterText">%s</p>',
					esc_html( sprintf( $labels['counter'], min( 1, $count ), $count ) )
				);
			}

			$foot = '<div class="sugarcommerce-carousel__foot">' . $play . $dots . $where . '</div>';
		}

		return sprintf(
			'<div id="%1$s" class="%2$s" style="%3$s" role="region" aria-roledescription="%4$s" aria-label="%5$s" data-wp-interactive="%6$s" data-wp-context="%7$s" data-wp-init="callbacks.start" data-wp-watch="callbacks.autoplay" data-wp-class--is-ready="context.ready" data-wp-class--is-static="state.isStatic" data-wp-on-async--pointerenter="actions.hold" data-wp-on-async--pointerleave="actions.release" data-wp-on-async--focusin="actions.hold" data-wp-on-async--focusout="actions.release">%8$s%9$s%10$s</div>',
			esc_attr( $id ),
			esc_attr( implode( ' ', $classes ) ),
			esc_attr( self::style( $args ) ),
			esc_attr( $labels['carousel'] ),
			esc_attr( $labels['region'] ),
			esc_attr( self::STORE ),
			esc_attr( (string) wp_json_encode( $context ) ),
			$nav,
			$track,
			$foot
		);
	}

	/**
	 * The state the markup reads, worked out on the server as the script
	 * would, so the page is drawn right before the script runs.
	 *
	 * @return void
	 * @since 1.0.0
	 */
	private static function state(): void {
		if ( ! function_exists( 'wp_interactivity_state' ) ) {
			return;
		}

		wp_interactivity_state(
			self::STORE,
			[
				'isStatic'   => static function (): bool {
					$context = wp_interactivity_get_context();

					return ! empty( $context['atStart'] ) && ! empty( $context['atEnd'] );
				},
				'dotCurrent' => static function (): bool {
					$context = wp_interactivity_get_context();

					return (int) ( $context['dot'] ?? -1 ) === (int) ( $context['first'] ?? 0 );
				},
				'dotHidden'  => static function (): bool {
					$context = wp_interactivity_get_context();

					return (int) ( $context['dot'] ?? 0 ) > max( 0, (int) ( $context['count'] ?? 0 ) - max( 1, (int) ( $context['visible'] ?? 1 ) ) );
				},
				'playLabel'  => static function (): string {
					$context = wp_interactivity_get_context();
					$labels  = (array) ( $context['labels'] ?? [] );

					return (string) ( ! empty( $context['playing'] ) ? ( $labels['pause'] ?? '' ) : ( $labels['play'] ?? '' ) );
				},
				'counterText' => static function (): string {
					$context = wp_interactivity_get_context();
					$count   = (int) ( $context['count'] ?? 0 );

					return sprintf( (string) ( $context['labels']['counter'] ?? '' ), min( $count, (int) ( $context['first'] ?? 0 ) + 1 ), $count );
				},
			]
		);
	}

	/**
	 * How many cards a list has.
	 *
	 * @param string $cards  The list.
	 * @param string $slide The class each card has.
	 *
	 * @return int
	 * @since 1.0.0
	 */
	private static function count( string $cards, string $slide ): int {
		$count = 0;
		$tags  = new WP_HTML_Tag_Processor( $cards );

		while ( $tags->next_tag( [ 'class_name' => $slide ] ) ) {
			++$count;
		}

		return $count;
	}

	/**
	 * The list made the track: its first element scrolls, in the tab
	 * order, and each card says where it is ("3 of 8").
	 *
	 * @param string                $cards   The list.
	 * @param string                $slide  The class each card has.
	 * @param string                $id     The track's id.
	 * @param int                   $count  How many cards.
	 * @param array<string, string> $labels The words.
	 *
	 * @return string
	 * @since 1.0.0
	 */
	private static function track( string $cards, string $slide, string $id, int $count, array $labels ): string {
		$tags = new WP_HTML_Tag_Processor( $cards );

		if ( ! $tags->next_tag() ) {
			return $cards;
		}

		$tags->add_class( 'sugarcommerce-carousel__track' );
		$tags->set_attribute( 'id', $id );
		$tags->set_attribute( 'tabindex', '0' );

		$n = 0;

		while ( $tags->next_tag( [ 'class_name' => $slide ] ) ) {
			++$n;
			$tags->add_class( 'sugarcommerce-carousel__slide' );
			$tags->set_attribute( 'aria-roledescription', $labels['slide'] );
			$tags->set_attribute( 'aria-label', sprintf( $labels['position'], $n, $count ) );
		}

		return $tags->get_updated_html();
	}

	/**
	 * The icons drawn unless others are given: a chevron each way, a
	 * triangle and two bars, in the text's colour.
	 *
	 * @return array<string, string>
	 * @since 1.0.0
	 */
	private static function icons(): array {
		$line = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="%s"/></svg>';
		$fill = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="%s"/></svg>';

		return [
			'previous' => sprintf( $line, 'M15.75 19.5 8.25 12l7.5-7.5' ),
			'next'     => sprintf( $line, 'm8.25 4.5 7.5 7.5-7.5 7.5' ),
			'play'     => sprintf( $fill, 'M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z' ),
			'pause'    => sprintf( $fill, 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' ),
		];
	}

	/**
	 * A CSS value safe inside a style attribute: no way out of the
	 * declaration.
	 *
	 * @param string $value The value.
	 *
	 * @return string '' when it is not one.
	 * @since 1.0.0
	 */
	private static function css_value( string $value ): string {
		$value = trim( $value );

		return '' === $value || 1 === preg_match( '/[;{}<>"\\\\]|\/\*/', $value ) ? '' : $value;
	}

	/**
	 * The files' version: the script's modification time.
	 *
	 * @return string
	 * @since 1.0.0
	 */
	private static function version(): string {
		$path = Assets::path( __FILE__, 'js/carousel.js' );

		return null !== $path && is_file( $path ) ? (string) filemtime( $path ) : '1.0.0';
	}
}
