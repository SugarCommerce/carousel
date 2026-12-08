/**
 * A carousel (SugarCommerce\Carousel\Carousel::wrap()), on
 * WordPress's Interactivity API.
 *
 * The row is the browser's own scrolling: the track is a list with
 * `overflow-x` and scroll snapping, so a finger, a trackpad, the keyboard
 * (the track is in the tab order) and focus moving to a card all scroll it
 * with no help. This adds what scrolling alone has not:
 *
 * - the arrows, which move on by as many cards as show and say when there
 *   is no further to go (`aria-disabled`, keeping focus where it is);
 * - the dots, one a card, the first card showing marked, those that could
 *   never be first hidden;
 * - autoplay, when asked for: a step every few seconds, back to the start
 *   from the end, held while a pointer is over it, it has focus or the tab
 *   is hidden, never started for a visitor who asks for less motion, and
 *   with a button to stop it;
 * - the region's name, from the heading just before it.
 *
 * A grid redrawn by the filters or a page drawn by the router is the
 * Interactivity API's to set up again; a track whose cards change is
 * measured again.
 */
import * as interactivity from '@wordpress/interactivity';

const { store, getContext, getElement } = interactivity;

// A listener's callback, run where the carousel was set up.
const withScope = interactivity.withScope || ( ( callback ) => callback );

const REDUCE = window.matchMedia( '(prefers-reduced-motion: reduce)' );

const HEADINGS = 'h1, h2, h3, h4, h5, h6';

/**
 * The carousel an element is in, its track and its cards.
 *
 * @param {Element} element Anything inside it.
 * @return {{root: Element, track: Element|null, slides: Element[]}} Its parts.
 */
function parts( element ) {
	const root = element.closest( '.sugarcommerce-carousel' ) || element;
	const track = root.querySelector( '.sugarcommerce-carousel__track' );
	const slides = track
		? Array.from( track.children ).filter( ( child ) =>
				child.classList.contains( 'sugarcommerce-carousel__slide' )
			)
		: [];

	return { root, track, slides };
}

/**
 * Whether the row runs right to left.
 *
 * @param {Element} track The track.
 * @return {boolean} Whether it does.
 */
function isRtl( track ) {
	return 'rtl' === window.getComputedStyle( track ).direction;
}

/**
 * How far a card's start is from the start of what shows, in pixels.
 *
 * @param {Element} track The track.
 * @param {Element} slide The card.
 * @return {number} The distance; below zero for a card scrolled past.
 */
function offset( track, slide ) {
	const box = track.getBoundingClientRect();
	const card = slide.getBoundingClientRect();

	return isRtl( track ) ? box.right - card.right : card.left - box.left;
}

/**
 * Bring a card to the start of what shows.
 *
 * @param {Element} track The track.
 * @param {Element} slide The card.
 */
function bring( track, slide ) {
	const distance = offset( track, slide );

	track.scrollBy( {
		left: isRtl( track ) ? -distance : distance,
		behavior: REDUCE.matches ? 'auto' : 'smooth',
	} );
}

/**
 * Bring the start back.
 *
 * @param {Element} track The track.
 */
function rewind( track ) {
	track.scrollTo( {
		left: 0,
		behavior: REDUCE.matches ? 'auto' : 'smooth',
	} );
}

/**
 * Where the row is: at either end, the first card showing, how many show
 * whole, how many there are.
 *
 * @param {Object}  context The carousel's context.
 * @param {Element} element Anything inside it.
 */
function measure( context, element ) {
	const { track, slides } = parts( element );

	if ( ! track ) {
		return;
	}

	const width = track.clientWidth;
	const scrolled = Math.abs( track.scrollLeft );
	const room = track.scrollWidth - width;
	const shown = slides.map( ( slide ) => ( {
		start: offset( track, slide ),
		end: offset( track, slide ) + slide.getBoundingClientRect().width,
	} ) );
	let first = shown.findIndex( ( card ) => card.start >= -2 );

	first = first < 0 ? Math.max( 0, slides.length - 1 ) : first;

	context.count = slides.length;
	context.atStart = scrolled <= 2;
	context.atEnd = scrolled >= room - 2;
	context.first = context.atEnd
		? Math.max( 0, slides.length - countWhole( shown, width ) )
		: first;
	context.visible = Math.max( 1, countWhole( shown, width ) );
}

/**
 * How many cards show whole.
 *
 * @param {{start: number, end: number}[]} shown Each card's place.
 * @param {number}                         width The row's width.
 * @return {number} How many.
 */
function countWhole( shown, width ) {
	return shown.filter( ( card ) => card.start >= -2 && card.end <= width + 2 )
		.length;
}

/**
 * The heading that names a carousel: the last one just before it, or just
 * before the block it is in (a Query Loop, a Collections block).
 *
 * @param {Element} root The carousel.
 * @return {Element|null} The heading.
 */
function headingOf( root ) {
	let node = root;

	for ( let depth = 0; node && depth < 3; depth++ ) {
		const before = node.previousElementSibling;

		if ( before ) {
			const found = before.matches( HEADINGS )
				? before
				: Array.from( before.querySelectorAll( HEADINGS ) ).pop();

			if ( found ) {
				return found;
			}
		}

		node = node.parentElement;

		if (
			! node ||
			node.matches( 'main, body, article, .wp-site-blocks' )
		) {
			break;
		}
	}

	return null;
}

const { actions } = store( 'sugarcommerce/carousel', {
	state: {
		get isStatic() {
			const context = getContext();

			return context.atStart && context.atEnd;
		},
		get dotCurrent() {
			const context = getContext();

			return context.dot === context.first;
		},
		get dotHidden() {
			const context = getContext();

			return context.dot > Math.max( 0, context.count - context.visible );
		},
		get playLabel() {
			const context = getContext();

			return context.playing ? context.labels.pause : context.labels.play;
		},
	},
	actions: {
		/**
		 * On by as many cards as show; from the end, autoplay goes back
		 * to the start.
		 *
		 * @param {boolean} wrap Whether to go back to the start at the end.
		 */
		next( wrap = false ) {
			const { track, slides } = parts( getElement().ref );

			if ( ! track ) {
				return;
			}

			const context = getContext();

			if ( context.atEnd ) {
				if ( true === wrap ) {
					rewind( track );
				}
				return;
			}

			const target =
				slides[
					Math.min(
						slides.length - 1,
						context.first + Math.max( 1, context.visible )
					)
				];

			if ( target ) {
				bring( track, target );
			}
		},
		/**
		 * Back by as many cards as show.
		 */
		prev() {
			const context = getContext();
			const { track, slides } = parts( getElement().ref );

			if ( ! track || context.atStart ) {
				return;
			}

			bring(
				track,
				slides[
					Math.max(
						0,
						context.first - Math.max( 1, context.visible )
					)
				]
			);
		},
		/**
		 * A dot: its card to the start.
		 */
		go() {
			const context = getContext();
			const { track, slides } = parts( getElement().ref );

			if ( track && slides[ context.dot ] ) {
				bring( track, slides[ context.dot ] );
			}
		},
		/**
		 * Autoplay's button: stop, or start again.
		 */
		toggle() {
			const context = getContext();

			context.playing = ! context.playing;
		},
		/**
		 * A pointer over it, or focus in it: autoplay waits.
		 */
		hold() {
			getContext().held = true;
		},
		/**
		 * The pointer gone, or focus gone out of it.
		 *
		 * @param {Event} event The event.
		 */
		release( event ) {
			const { ref } = getElement();

			if (
				'focusout' === event?.type &&
				event.relatedTarget &&
				ref.contains( event.relatedTarget )
			) {
				return;
			}

			// Focus still inside keeps holding after the pointer leaves.
			if (
				'pointerleave' === event?.type &&
				ref.contains( ref.ownerDocument.activeElement )
			) {
				return;
			}

			getContext().held = false;
		},
	},
	callbacks: {
		/**
		 * Set the carousel up: its name, and where the row is, kept up
		 * to date as it scrolls, resizes and its cards change.
		 *
		 * @return {Function} What undoes it.
		 */
		start() {
			const { ref } = getElement();
			const { root, track } = parts( ref );

			if ( ! track ) {
				return () => {};
			}

			const context = getContext();

			const heading = headingOf( root );

			if ( heading ) {
				heading.id = heading.id || `${ root.id }-heading`;
				root.setAttribute( 'aria-labelledby', heading.id );
			}

			let frame = 0;
			const update = withScope( () => {
				frame = 0;
				measure( context, ref );
			} );
			const soon = () => {
				if ( ! frame ) {
					frame = window.requestAnimationFrame( update );
				}
			};
			const hidden = withScope( () => {
				context.away = document.hidden;
			} );
			const resized = new window.ResizeObserver( soon );
			const changed = new window.MutationObserver( soon );

			track.addEventListener( 'scroll', soon, { passive: true } );
			document.addEventListener( 'visibilitychange', hidden );
			resized.observe( track );
			changed.observe( track, { childList: true } );

			context.playing = context.autoplay && ! REDUCE.matches;
			measure( context, ref );
			context.ready = true;

			return () => {
				track.removeEventListener( 'scroll', soon );
				document.removeEventListener( 'visibilitychange', hidden );
				resized.disconnect();
				changed.disconnect();
				window.cancelAnimationFrame( frame );
			};
		},
		/**
		 * Autoplay: a step every few seconds while it is playing and
		 * nothing holds it.
		 *
		 * @return {Function|undefined} What stops it.
		 */
		autoplay() {
			const context = getContext();

			if (
				! context.autoplay ||
				! context.playing ||
				context.held ||
				context.away ||
				context.count < 2
			) {
				return undefined;
			}

			const step = withScope( () => actions.next( true ) );
			const timer = window.setInterval(
				step,
				Math.max( 2000, context.interval || 5000 )
			);

			return () => window.clearInterval( timer );
		},
	},
} );
