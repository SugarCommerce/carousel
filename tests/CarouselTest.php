<?php
/**
 * A list made a carousel.
 *
 * @package SugarCommerce\Carousel
 */

declare( strict_types=1 );

namespace SugarCommerce\Carousel\Tests;

use PHPUnit\Framework\TestCase;
use SugarCommerce\Carousel\Carousel;

/**
 * The list becomes the track and each card a slide that says where it is;
 * the arrows, dots and autoplay are drawn as asked; the words and icons
 * are the caller's; the script and the stylesheet are loaded.
 */
final class CarouselTest extends TestCase {

	private const string LIST = '<ul class="cards"><li class="card">A</li><li class="card">B</li><li class="card">C</li><li class="other">x</li></ul>';

	protected function setUp(): void {
		carousel_reset();
	}

	private function needs_html_api(): void {
		if ( ! class_exists( 'WP_HTML_Tag_Processor' ) ) {
			$this->markTestSkipped( 'No WordPress on disk to read the HTML API from.' );
		}
	}

	public function test_the_list_is_the_track_and_each_card_a_slide(): void {
		$this->needs_html_api();

		$html = Carousel::wrap( self::LIST, [
			'slide' => 'card',
			'columns' => 3,
			'id' => 'row',
		] );

		$this->assertStringStartsWith( '<div id="row" class="sugarcommerce-carousel sugarcommerce-carousel--arrows-top"', $html );
		$this->assertStringContainsString( 'style="--sugarcommerce-carousel-columns:3;"', $html );
		$this->assertStringContainsString( 'role="region" aria-roledescription="carousel" aria-label="Carousel" data-wp-interactive="sugarcommerce/carousel"', $html );
		$this->assertStringContainsString( '<ul id="row-track" tabindex="0" class="cards sugarcommerce-carousel__track">', $html );
		$this->assertSame( 3, substr_count( $html, 'sugarcommerce-carousel__slide' ) );
		$this->assertStringContainsString( '<li aria-label="2 of 3" aria-roledescription="slide" class="card sugarcommerce-carousel__slide">B</li>', $html );
		$this->assertStringContainsString( '<li class="other">x</li>', $html );

		// Three cards, three showing: at the end already, so Next starts disabled.
		$this->assertStringContainsString( 'class="sugarcommerce-carousel__button sugarcommerce-carousel__next" aria-label="Next" aria-controls="row-track" aria-disabled="true"', $html );
		$this->assertStringNotContainsString( 'sugarcommerce-carousel__foot', $html );

		$this->assertContains( Carousel::handle(), $GLOBALS['carousel_wp']['enqueued'] );
		$this->assertContains( 'module:' . Carousel::handle(), $GLOBALS['carousel_wp']['enqueued'] );
		$this->assertSame( [ '@wordpress/interactivity' ], $GLOBALS['carousel_wp']['modules'][ Carousel::handle() ]['deps'] );
		$this->assertStringEndsWith( '/carousel/assets/js/carousel.js', $GLOBALS['carousel_wp']['modules'][ Carousel::handle() ]['src'] );
		$this->assertArrayHasKey( 'dotHidden', $GLOBALS['carousel_wp']['state'][ Carousel::STORE ] );
	}

	public function test_dots_autoplay_side_arrows_words_and_icons_are_the_callers(): void {
		$this->needs_html_api();

		$html = Carousel::wrap(
			self::LIST,
			[
				'slide'    => 'card',
				'columns'  => 2,
				'arrows'   => 'sides',
				'dots'     => true,
				'autoplay' => true,
				'gap'      => 'var(--wp--preset--spacing--30)',
				'class'    => 'my-row',
				'labels'   => [
					'region'   => 'Products',
					'previous' => 'Previous products',
					'dot'      => 'Card %1$d of %2$d',
				],
				'icons'    => [ 'next' => '<i>next</i>' ],
			]
		);

		$this->assertStringContainsString( 'class="sugarcommerce-carousel sugarcommerce-carousel--arrows-sides has-dots has-autoplay my-row"', $html );
		$this->assertStringContainsString( '--sugarcommerce-carousel-gap:var(--wp--preset--spacing--30);', $html );
		$this->assertStringContainsString( 'aria-label="Products"', $html );
		$this->assertStringContainsString( 'aria-label="Previous products"', $html );
		$this->assertStringContainsString( '<i>next</i></button>', $html );
		$this->assertSame( 3, substr_count( $html, 'class="sugarcommerce-carousel__dot"' ) );
		$this->assertStringContainsString( 'aria-label="Card 3 of 3"', $html );
		$this->assertStringContainsString( 'sugarcommerce-carousel__play', $html );
		$this->assertStringContainsString( '&quot;playing&quot;:true', $html );
	}

	public function test_one_at_a_time_says_where_it_is_in_words(): void {
		$this->needs_html_api();

		$html = Carousel::wrap(
			self::LIST,
			[
				'slide'   => 'card',
				'single'  => true,
				'counter' => true,
				'id'      => 'pages',
				'labels'  => [ 'counter' => 'Page %1$d of %2$d' ],
			]
		);

		$this->assertStringContainsString( 'class="sugarcommerce-carousel sugarcommerce-carousel--arrows-top is-single has-counter"', $html );
		$this->assertStringContainsString( 'style="--sugarcommerce-carousel-columns:1;"', $html );
		$this->assertStringContainsString( '<p class="sugarcommerce-carousel__counter" aria-live="polite" data-wp-text="state.counterText">Page 1 of 3</p>', $html );
		$this->assertStringContainsString( '&quot;counter&quot;:&quot;Page %1$d of %2$d&quot;', $html );
		$this->assertStringNotContainsString( 'sugarcommerce-carousel__dot"', $html );
		$this->assertArrayHasKey( 'counterText', $GLOBALS['carousel_wp']['state'][ Carousel::STORE ] );

		// Without it, no words under the row.
		$this->assertStringNotContainsString( '__counter', Carousel::wrap( self::LIST, [ 'slide' => 'card' ] ) );
	}

	public function test_nothing_to_make_a_carousel_of_is_left_alone(): void {
		$this->assertSame( self::LIST, Carousel::wrap( self::LIST, [] ) );
		$this->assertSame( '', Carousel::wrap( '', [ 'slide' => 'card' ] ) );
		$this->assertSame( [], $GLOBALS['carousel_wp']['enqueued'] );
	}

	public function test_the_arguments_are_checked(): void {
		$args = Carousel::args(
			[
				'columns' => 40,
				'arrows'  => 'left',
				'gap'     => '1rem;} body{display:none',
				'class'   => [ 'ok', 'no"pe' ],
			]
		);

		$this->assertSame( 8, $args['columns'] );
		$this->assertSame( 'top', $args['arrows'] );
		$this->assertSame( '', $args['gap'] );
		$this->assertSame( [ 'ok', 'nope' ], $args['class'] );
		$this->assertSame( 1, Carousel::args( [ 'columns' => 0 ] )['columns'] );
		$this->assertSame( 1, Carousel::args( [ 'columns' => 4, 'single' => true ] )['columns'] );
		$this->assertFalse( Carousel::args( [] )['single'] );
		$this->assertSame( 2000, Carousel::args( [ 'interval' => 10 ] )['interval'] );
	}

	public function test_a_blocks_spacing_is_the_gap(): void {
		$this->assertSame( 'var(--wp--preset--spacing--40)', Carousel::gap( 'var:preset|spacing|40' ) );
		$this->assertSame( 'var(--wp--preset--spacing--x-large)', Carousel::gap( 'VAR:PRESET|SPACING|x-large' ) );
		$this->assertSame( '1.5rem', Carousel::gap( ' 1.5rem ' ) );
		$this->assertSame( 'calc(1rem + 2px)', Carousel::gap( 'calc(1rem + 2px)' ) );

		// One per side: across the row is what counts.
		$this->assertSame( '24px', Carousel::gap( [ 'top' => '8px', 'left' => '24px' ] ) );
		$this->assertSame( '8px', Carousel::gap( [ 'top' => '8px' ] ) );

		foreach ( [ '12px', '5%', 'var(--gap)', 'clamp(1rem, 2vw, 3rem)' ] as $kept ) {
			$this->assertSame( $kept, Carousel::gap( $kept ), $kept );
		}

		// Nothing that could close the rule, and nothing that is not one.
		foreach ( [ '1rem;} body{display:none', 'url("x")', '1rem"', 'url(x)<', '', 'var:preset|spacing|4 0' ] as $refused ) {
			$this->assertSame( '', Carousel::gap( $refused ), $refused );
		}

		$this->assertSame( '', Carousel::gap( null ) );
		$this->assertSame( '', Carousel::gap( [ 'left' => [ 'x' ] ] ) );
	}

	public function test_a_filter_has_the_last_word(): void {
		$this->needs_html_api();

		$GLOBALS['carousel_wp']['filters']['sugarcommerce_carousel_html'][] = static fn( string $html, array $args ): string => $args['count'] . ':' . strlen( $html );

		$this->assertMatchesRegularExpression( '/^3:\d+$/', Carousel::wrap( self::LIST, [ 'slide' => 'card' ] ) );
	}

	public function test_the_stylesheet_keeps_the_look_at_no_specificity(): void {
		$css  = (string) file_get_contents( dirname( __DIR__ ) . '/assets/css/carousel.css' );
		$look = substr( $css, (int) strpos( $css, '/* ==== How it looks' ) );

		$this->assertStringContainsString( ':where(.sugarcommerce-carousel__button) {', $look );

		// Every rule that paints -- a background, a border, a radius, a shadow -- is in the look's half.
		$work = substr( $css, 0, (int) strpos( $css, '/* ==== How it looks' ) );

		$this->assertDoesNotMatchRegularExpression( '/\n\t(background(-color)?: (?!transparent)|border(-radius)?: (?!0)|box-shadow:)/', $work );
		$this->assertStringContainsString( '@container sugarcommerce-carousel', $work );
		$this->assertStringContainsString( 'prefers-reduced-motion', $css );
		$this->assertStringContainsString( ':dir(rtl)', $work );

		$script = (string) file_get_contents( dirname( __DIR__ ) . '/assets/js/carousel.js' );

		$this->assertStringContainsString( "store( '" . Carousel::STORE . "'", $script );

		// What another script beside it hears and says, as the README has it.
		foreach ( [ "'sugarcommerce-carousel:change'", "'sugarcommerce-carousel:go'", "'data-sugarcommerce-carousel-go'" ] as $name ) {
			$this->assertStringContainsString( $name, $script );
		}
	}
}
