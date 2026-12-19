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
 * - "2 of 14" under the row (`counter`), for a row with too many for dots;
 * - the arrow keys on the track, a card on or back, Home and End;
 * - controls anywhere on the page that go to a card -- thumbnails, say:
 *   an element with `data-sugarcommerce-carousel-go="{index}"` and
 *   `aria-controls="{track's id}"`, `aria-current="true"` on the one whose
 *   card is first, kept in sight in a row of them that scrolls;
 * - two events on the carousel, for a script of its own beside it:
 *   `sugarcommerce-carousel:change` when the first card changes
 *   (`detail: { index, count }`; it bubbles, so a block around the
 *   carousel hears it), and `sugarcommerce-carousel:go` heard
 *   (`detail: { index, instant }`) to bring a card to the start;
 * - the region's name, from the heading just before it.
 *
 * A grid redrawn by the filters or a page drawn by the router is the
 * Interactivity API's to set up again; a track whose cards change is
 * measured again.
 */
import {
	store,
	getContext,
	getElement,
	withScope,
} from '@wordpress/interactivity';

const REDUCE = window.matchMedia( '(prefers-reduced-motion: reduce)' );

const HEADINGS = 'h1, h2, h3, h4, h5, h6';

/**
 * What marks a control that goes to a card.
 */
const GO = 'data-sugarcommerce-carousel-go';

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
 * The card each row was last sent to, while it is on its way there, and
 * the wait that forgets it once the row is still.
 */
const AIMS = new WeakMap();
const STILL = new WeakMap();

/**
 * How long a row is still before a move starts from where it is again.
 */
const SETTLED = 200;

/**
 * Forget a row's aim once it has been still a moment: called as it is
 * sent somewhere, and again as it scrolls.
 *
 * @param {Element} track The track.
 */
function settling( track ) {
	window.clearTimeout( STILL.get( track ) );
	STILL.set(
		track,
		window.setTimeout( () => AIMS.delete( track ), SETTLED )
	);
}

/**
 * Where a move starts: the card the row was last sent to, while it is on
 * its way, else the first card showing -- which is measured a frame after
 * the row moves, so two presses in a row would otherwise go to the same
 * card twice.
 *
 * @param {Element} track   The track.
 * @param {Object}  context The carousel's context.
 * @return {number} The card.
 */
function from( track, context ) {
	return AIMS.has( track ) ? AIMS.get( track ) : context.first;
}

/**
 * Bring a card to the start of what shows.
 *
 * Scrolled to where it ends, not by how far: a scroll by a distance is
 * one in a direction, which a card that stops a swipe
 * (`scroll-snap-stop: always`, a one-at-a-time row's) holds at the next
 * card, however far it was to go.
 *
 * @param {Element} track   The track.
 * @param {Element} slide   The card.
 * @param {boolean} instant Whether to jump rather than glide.
 */
function bring( track, slide, instant = false ) {
	const distance = offset( track, slide );
	const place = parts( track ).slides.indexOf( slide );

	if ( place >= 0 ) {
		AIMS.set( track, place );
		settling( track );
	}

	track.scrollTo( {
		left: track.scrollLeft + ( isRtl( track ) ? -distance : distance ),
		behavior: instant || REDUCE.matches ? 'auto' : 'smooth',
	} );
}

/**
 * The controls on the page that go to a track's cards.
 *
 * @param {Element} track The track.
 * @return {Element[]} Them.
 */
function goes( track ) {
	return track.id
		? Array.from(
				track.ownerDocument.querySelectorAll(
					`[${ GO }][aria-controls="${ window.CSS.escape( track.id ) }"]`
				)
			)
		: [];
}

/**
 * Keep a control that goes to a card in sight, in a row of them that
 * scrolls sideways (a strip of thumbnails), without scrolling the page.
 *
 * @param {Element} control The control.
 */
function inSight( control ) {
	let row = control.parentElement;

	for ( let up = 0; row && up < 3; up++, row = row.parentElement ) {
		const overflow = window.getComputedStyle( row ).overflowX;

		if (
			( 'auto' === overflow || 'scroll' === overflow ) &&
			row.scrollWidth > row.clientWidth
		) {
			const box = row.getBoundingClientRect();
			const own = control.getBoundingClientRect();

			row.scrollTo( {
				left:
					row.scrollLeft +
					( own.left + own.width / 2 - ( box.left + box.width / 2 ) ),
				behavior: REDUCE.matches ? 'auto' : 'smooth',
			} );

			return;
		}
	}
}

/**
 * Fill "%1$d of %2$d" -- or "%1$s of %2$s", or "%d of %d", as sprintf()
 * on the server would.
 *
 * @param {string} words   The words.
 * @param {number} place   The card showing, from 1.
 * @param {number} howMany How many there are.
 * @return {string} The words filled.
 */
function placeOf( words, place, howMany ) {
	const values = [ place, howMany ];
	let next = 0;

	return String( words || '' ).replace(
		/%(?:([12])\$)?[sd]/g,
		( match, at ) =>
			String( values[ at ? Number( at ) - 1 : next++ ] ?? '' )
	);
}

/**
 * Bring the start back.
 *
 * @param {Element} track The track.
 */
function rewind( track ) {
	AIMS.set( track, 0 );
	settling( track );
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
		get counterText() {
			const context = getContext();

			return placeOf(
				context.labels.counter,
				Math.min( context.count, context.first + 1 ),
				context.count
			);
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

			if ( context.atEnd && ! AIMS.has( track ) ) {
				if ( true === wrap ) {
					rewind( track );
				}
				return;
			}

			const target =
				slides[
					Math.min(
						slides.length - 1,
						from( track, context ) + Math.max( 1, context.visible )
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

			if ( ! track || from( track, context ) <= 0 ) {
				return;
			}

			bring(
				track,
				slides[
					Math.max(
						0,
						from( track, context ) - Math.max( 1, context.visible )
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
			let told = -1;
			const update = withScope( () => {
				frame = 0;
				measure( context, ref );

				if ( told === context.first ) {
					return;
				}

				told = context.first;

				for ( const control of goes( track ) ) {
					if ( Number( control.getAttribute( GO ) ) === told ) {
						control.setAttribute( 'aria-current', 'true' );
						inSight( control );
					} else {
						control.removeAttribute( 'aria-current' );
					}
				}

				// It bubbles: a block around the carousel hears it too.
				root.dispatchEvent(
					new window.CustomEvent( 'sugarcommerce-carousel:change', {
						bubbles: true,
						detail: { index: told, count: context.count },
					} )
				);
			} );
			const to = ( index, instant = false ) => {
				const { slides } = parts( ref );

				if ( slides[ index ] ) {
					bring( track, slides[ index ], instant );
				}
			};
			const keyed = withScope( ( event ) => {
				if ( event.target !== track ) {
					return;
				}

				// A card at a time, as the browser's own scrolling would.
				const { slides } = parts( ref );
				const back = isRtl( track ) ? 'ArrowRight' : 'ArrowLeft';
				const on = isRtl( track ) ? 'ArrowLeft' : 'ArrowRight';
				const at = from( track, context );
				const where = {
					[ back ]: at - 1,
					[ on ]: at + 1,
					Home: 0,
					End: slides.length - 1,
				}[ event.key ];

				if ( undefined === where ) {
					return;
				}

				event.preventDefault();
				to( Math.max( 0, Math.min( slides.length - 1, where ) ) );
			} );
			const clicked = ( event ) => {
				const control = event.target.closest?.( `[${ GO }]` );

				if (
					! control ||
					control.getAttribute( 'aria-controls' ) !== track.id
				) {
					return;
				}

				event.preventDefault();
				to( Number( control.getAttribute( GO ) ) );
			};
			const asked = ( event ) =>
				to(
					Number( event.detail?.index ),
					Boolean( event.detail?.instant )
				);
			const soon = () => {
				settling( track );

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
			track.addEventListener( 'keydown', keyed );
			document.addEventListener( 'click', clicked );
			root.addEventListener( 'sugarcommerce-carousel:go', asked );
			document.addEventListener( 'visibilitychange', hidden );
			resized.observe( track );
			changed.observe( track, { childList: true } );

			context.playing = context.autoplay && ! REDUCE.matches;
			update();
			context.ready = true;

			return () => {
				window.clearTimeout( STILL.get( track ) );
				AIMS.delete( track );
				track.removeEventListener( 'scroll', soon );
				track.removeEventListener( 'keydown', keyed );
				document.removeEventListener( 'click', clicked );
				root.removeEventListener( 'sugarcommerce-carousel:go', asked );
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
