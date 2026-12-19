# Carousel

Any list of cards made one row that scrolls sideways -- a Query Loop's
posts, a block's cards, a list of reviews -- with arrows, dots and
autoplay, and a look that is the theme's.

## What it does

`Carousel::wrap()` takes the list as it was drawn and makes its first
element the **track**: one row that scrolls with the browser's own scroll
snapping. With no script it is still a row a finger, a trackpad or the
keyboard scrolls (the track is in the tab order); a script module on
WordPress's Interactivity API adds the arrows, dots and autoplay. Until the
script has run the controls keep their room but do not show, so nothing
moves.

## Features

* Make any drawn list of cards one row that scrolls sideways, with or
  without a script
* Add **arrows** above the row (`top`) or over its sides (`sides`), which
  move on by as many cards as show and say when there is no further to go
* Show one card at a time, the row's whole width at every size (`single`):
  a gallery, a book's pages
* Say where it is in words, "2 of 14", in place of dots (`counter`), for one
  card at a time with too many for dots
* Step a card on or back with the arrow keys on the row, Home and End to the
  ends
* Go to a card from controls anywhere on the page -- thumbnails, a list of
  pages -- the one for the card showing marked
* Tell a script beside it which card shows, and take its word to show
  another
* Add **dots**, one a card, the first card showing marked, those that could
  never be first hidden
* **Autoplay** a step every few seconds, held while a pointer is over it, it
  has focus or the tab is hidden, never started for a visitor who asks for
  less motion, with a button to stop it
* Name the region from the heading just before it, and tell a screen reader
  where each card is ("3 of 8")
* Show and scroll the same row in the block editor as on the site
* Style it from the theme: how it looks is at `:where()`, in the theme's
  presets

## Installation

```bash
composer require sugarcommerce/carousel
```

## Quick start

```php
use SugarCommerce\Carousel\Carousel;

echo Carousel::wrap( $list_html, [
	'slide'    => 'wp-block-post',       // the class each card has (required)
	'columns'  => 4,                     // showing at once on a wide row, 1-8
	'single'   => false,                 // one at a time, the row's whole width, at every size
	'arrows'   => 'top',                 // top, sides or none
	'dots'     => true,
	'counter'  => false,                 // "2 of 14" under the row
	'autoplay' => false,
	'gap'      => 'var(--wp--preset--spacing--40)', // '' for the theme's block gap
	'class'    => 'my-row',
	'labels'   => [
		'region'   => __( 'Products', 'my-plugin' ),
		'previous' => __( 'Previous products', 'my-plugin' ),
		'next'     => __( 'Next products', 'my-plugin' ),
	],
	'icons'    => [ 'previous' => $chevron_left_svg, 'next' => $chevron_right_svg ],
] );
```

`wrap()` registers and enqueues the stylesheet and the script module
itself. A list with no `slide`, or an empty one, comes back as it was.

The words are `region`, `carousel` (what the region is), `previous`,
`next`, `dots`, `dot` (`%1$d` of `%2$d`), `slide`, `position` (`%1$d` of
`%2$d`), `counter` (`%1$d` of `%2$d`), `pause` and `play`, in English
unless given. The icons are
`previous`, `next`, `play` and `pause`, printed as given -- pass your icon
set's markup -- and a plain chevron, triangle and two bars otherwise.

The markup is filtered by `sugarcommerce_carousel_html` ( `$html`, `$args`
with `count` ).

For a block's stylesheet, so it loads only on a page with the block:

```php
add_action( 'init', function () {
	Carousel::register();
	wp_enqueue_block_style( 'core/post-template', Carousel::block_style() );
} );
```

`Carousel::enqueue_style()` loads it anywhere else (an editor preview);
`Carousel::handle()` is the stylesheet's handle and the script module's id
(`sugarcommerce-carousel`, another for a prefixed copy) -- list it for the
Interactivity API router if your pages are swapped in place.

## Thumbnails, and a script beside it

A control anywhere on the page goes to a card when it carries the card's
place, from 0, and names the track: the carousel's id with `-track`.

```php
echo Carousel::wrap( $pictures, [ 'slide' => 'picture', 'single' => true, 'arrows' => 'sides', 'id' => 'my-gallery' ] );
?>
<button type="button" data-sugarcommerce-carousel-go="2" aria-controls="my-gallery-track">…</button>
```

The one whose card shows has `aria-current="true"`; print it on the first
yourself, so it is right before the script runs. In a row of them that
scrolls sideways, it is kept in sight.

A script of your own hears which card shows, and can ask for another:

```js
const carousel = document.getElementById( 'my-gallery' );

carousel.addEventListener( 'sugarcommerce-carousel:change', ( event ) => {
	// event.detail.index: the first card showing, from 0; .count: how many.
} );

carousel.dispatchEvent(
	new CustomEvent( 'sugarcommerce-carousel:go', { detail: { index: 3, instant: true } } )
);
```

`change` comes once as the carousel starts, and again each time the first
card showing is another, and it bubbles: a block wrapped around the
carousel can listen on its own element. `instant` jumps there rather than
gliding.

## In the block editor

A block that draws a carousel in the editor -- a server-side preview, or a
Query Loop made one -- imports the editor half into its own build, so the
canvas shows and scrolls the row as the site does:

```js
import {
	CarouselArrows,
	CarouselFoot,
	carouselClasses,
	gapOf,
	useCarousels,
} from '../../../../my-plugin/libraries/sugarcommerce/carousel/assets/js/editor';

// Every carousel a preview draws, arrows and dots working.
const ref = useCarousels( attributes.carousel );
<div ref={ ref }><ServerSideRender block="my-plugin/cards" attributes={ attributes } /></div>;

// Or a carousel the block draws itself, in the words and icons the site has.
<div className={ carouselClasses( 'top', { dots: true } ) }>
	<CarouselArrows labels={ labels } icons={ icons } />
	<ul className="sugarcommerce-carousel__track">{ cards }</ul>
	<CarouselFoot dots labels={ labels } icons={ icons } />
</div>;
```

The editor does not run the site's script module; `wire( root )`, which
`useCarousels()` calls for each carousel it finds, does the same to the
same markup. `labels` and `icons` are what `wrap()` is given -- hand the
editor the site's, or the editor's arrows will not be the site's -- and
English and the package's own icons otherwise. `Carousel::gap( $block_gap
)` makes a block's `blockGap` style the `gap` argument, and `gapOf()` is
its twin in the editor. `Carousel::enqueue_style()` puts the stylesheet in
the editor.

## Styling

The stylesheet has two halves. What makes it work -- the track, snapping,
how many show by the row's own width (it is a size container:
`@container sugarcommerce-carousel`), where the arrows and dots go, right
to left, less motion -- is at the specificity it needs. How it looks --
the buttons' ground, line, radius and shadow, the dots, focus rings -- is
at `:where()`, in the theme's colours through its presets, so any rule a
theme writes wins.

| Variable | Default |
|---|---|
| `--sugarcommerce-carousel-columns` | 4 (`columns` sets it inline) |
| `--sugarcommerce-carousel-gap` | the theme's block gap (`gap` sets it inline) |
| `--sugarcommerce-carousel-peek` | `clamp(1.25rem, 6%, 4rem)` of the next card |
| `--sugarcommerce-carousel-button` | `2.5rem` |
| `--sugarcommerce-carousel-surface` | `--wp--preset--color--base`, else `Canvas` |
| `--sugarcommerce-carousel-line` / `-line-strong` | the text colour at 18% / 40% |
| `--sugarcommerce-carousel-focus` | `--wp--preset--color--accent`, else the text colour |
| `--sugarcommerce-carousel-arrows-top` | `40%`: side arrows, from the top |

A theme moves the top arrows beside its own "See all" link with
`.sugarcommerce-carousel--arrows-top .sugarcommerce-carousel__nav`.

## Requirements

* PHP 8.3 or later
* WordPress 7.2 or later

## License

GPL-2.0-or-later
