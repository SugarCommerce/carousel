/**
 * A carousel in the block editor, drawn as the site draws it (Carousel.php)
 * and working there: the arrows move on by as many cards as show and say
 * when there is no further to go, and the dots follow the row.
 *
 * The site's script is a script module on the Interactivity API, which the
 * editor does not run; `wire()` does the same few things to the same
 * markup. Source for a block's own build to import -- wp-scripts resolves
 * the `@wordpress/*` packages to the editor's -- not a script of its own:
 *
 *     import { useCarousels } from '…/sugarcommerce/carousel/assets/js/editor';
 *
 * The words (`labels`) and icons (`icons`, markup) are the caller's, as
 * Carousel::wrap() is given them, so the editor shows what the site does;
 * English and the package's own icons otherwise. The stylesheet is
 * Carousel::enqueue_style()'s. createElement rather than JSX, so the
 * tests need no compiler.
 */
import {
	createElement as h,
	useEffect,
	useRef,
	useState,
} from '@wordpress/element';

/** The words, unless the caller gives its own (Carousel::labels()). */
export const LABELS = {
	previous: 'Previous',
	next: 'Next',
	dots: 'Choose where to scroll to',
	dot: 'Go to %1$d of %2$d',
	pause: 'Stop moving',
	play: 'Start moving',
};

/**
 * An icon's markup, as Carousel.php draws its own.
 *
 * @param {string} kind `line` or `fill`.
 * @param {string} path The path it draws.
 * @return {string} The markup.
 */
const svg = ( kind, path ) =>
	'line' === kind
		? `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${ path }"/></svg>`
		: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${ path }"/></svg>`;

/** The icons, unless the caller gives its own: Carousel.php's. */
export const ICONS = {
	previous: svg( 'line', 'M15.75 19.5 8.25 12l7.5-7.5' ),
	next: svg( 'line', 'm8.25 4.5 7.5 7.5-7.5 7.5' ),
	play: svg(
		'fill',
		'M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z'
	),
	pause: svg( 'fill', 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' ),
};

/**
 * Some words with numbers put in: `%1$d of %2$d`.
 *
 * @param {string}   words   The words.
 * @param {number[]} numbers The numbers, in order.
 * @return {string} The words.
 */
const filled = ( words, numbers ) =>
	String( words ).replace( /%(\d)\$d/g, ( match, place ) =>
		String( numbers[ Number( place ) - 1 ] ?? match )
	);

/**
 * How far a card's start is from the start of what shows.
 *
 * @param {Element} track The track.
 * @param {Element} slide The card.
 * @return {number} Pixels.
 */
function offset( track, slide ) {
	const box = track.getBoundingClientRect();
	const card = slide.getBoundingClientRect();
	const rtl =
		'rtl' ===
		track.ownerDocument.defaultView.getComputedStyle( track ).direction;

	return rtl ? box.right - card.right : card.left - box.left;
}

/**
 * Make a carousel's arrows and dots work, in the editor.
 *
 * @param {Element} root The carousel (`.sugarcommerce-carousel`).
 * @return {() => void} What undoes it.
 */
export function wire( root ) {
	// Looked for each time: the editor draws the list late, and again.
	const trackOf = () =>
		root.querySelector( '.sugarcommerce-carousel__track' );

	// The cards showing: the editor keeps a hidden copy of the one being
	// edited beside it.
	const slides = () =>
		Array.from( trackOf()?.children || [] ).filter(
			( slide ) => slide.getClientRects().length > 0
		);
	const where = () => {
		const track = trackOf();
		const width = track.clientWidth;
		const shown = slides().map( ( slide ) => ( {
			start: offset( track, slide ),
			end: offset( track, slide ) + slide.getBoundingClientRect().width,
		} ) );
		const whole = shown.filter(
			( card ) => card.start >= -2 && card.end <= width + 2
		).length;
		const scrolled = Math.abs( track.scrollLeft );
		const atEnd = scrolled >= track.scrollWidth - width - 2;
		const first = Math.max(
			0,
			shown.findIndex( ( card ) => card.start >= -2 )
		);

		return {
			atStart: scrolled <= 2,
			atEnd,
			visible: Math.max( 1, whole ),
			first: atEnd ? Math.max( 0, shown.length - whole ) : first,
			count: shown.length,
		};
	};
	const bring = ( slide ) => {
		const track = trackOf();

		if ( ! slide || ! track ) {
			return;
		}

		const distance = offset( track, slide );
		const rtl =
			'rtl' ===
			track.ownerDocument.defaultView.getComputedStyle( track ).direction;

		track.scrollBy( {
			left: rtl ? -distance : distance,
			behavior: 'smooth',
		} );
	};
	const draw = () => {
		if ( ! trackOf() ) {
			return;
		}

		const now = where();

		root.classList.add( 'is-ready' );
		root.classList.toggle( 'is-static', now.atStart && now.atEnd );
		root.querySelectorAll( '.sugarcommerce-carousel__prev' ).forEach(
			( button ) =>
				button.setAttribute( 'aria-disabled', String( now.atStart ) )
		);
		root.querySelectorAll( '.sugarcommerce-carousel__next' ).forEach(
			( button ) =>
				button.setAttribute( 'aria-disabled', String( now.atEnd ) )
		);
		root.querySelectorAll( '.sugarcommerce-carousel__dot' ).forEach(
			( dot, index ) => {
				dot.setAttribute(
					'aria-current',
					String( index === now.first )
				);
				dot.hidden = index > Math.max( 0, now.count - now.visible );
			}
		);
	};
	const click = ( event ) => {
		const button = event.target.closest( 'button' );

		if ( ! button || ! root.contains( button ) || ! trackOf() ) {
			return;
		}

		const now = where();
		const list = slides();

		if ( button.classList.contains( 'sugarcommerce-carousel__next' ) ) {
			bring(
				list[ Math.min( list.length - 1, now.first + now.visible ) ]
			);
		} else if (
			button.classList.contains( 'sugarcommerce-carousel__prev' )
		) {
			bring( list[ Math.max( 0, now.first - now.visible ) ] );
		} else if (
			button.classList.contains( 'sugarcommerce-carousel__dot' )
		) {
			bring(
				list[
					Array.from(
						root.querySelectorAll( '.sugarcommerce-carousel__dot' )
					).indexOf( button )
				]
			);
		}
	};
	const view = root.ownerDocument.defaultView;
	const resized = new view.ResizeObserver( draw );
	const changed = new view.MutationObserver( draw );
	const scrolled = ( event ) => {
		if ( event.target === trackOf() ) {
			draw();
		}
	};

	// A scroll does not bubble; caught on its way down instead.
	root.addEventListener( 'scroll', scrolled, {
		capture: true,
		passive: true,
	} );
	root.addEventListener( 'click', click );
	resized.observe( root );
	// The cards, and the dots, as the editor draws them again.
	changed.observe( root, { childList: true, subtree: true } );
	draw();

	return () => {
		root.removeEventListener( 'scroll', scrolled, { capture: true } );
		root.removeEventListener( 'click', click );
		resized.disconnect();
		changed.disconnect();
	};
}

/**
 * Wire every carousel inside an element, as its contents are drawn and
 * drawn again (a server-side preview arrives late, and anew on each
 * change).
 *
 * @param {boolean} active Whether to.
 * @return {Object} The ref to put on the element.
 */
export function useCarousels( active ) {
	const ref = useRef();

	useEffect( () => {
		const element = ref.current;

		if ( ! active || ! element ) {
			return undefined;
		}

		const wired = new Map();
		const sweep = () => {
			const found = Array.from(
				element.querySelectorAll( '.sugarcommerce-carousel' )
			);

			wired.forEach( ( undo, root ) => {
				if ( ! found.includes( root ) ) {
					undo();
					wired.delete( root );
				}
			} );
			found.forEach( ( root ) => {
				if ( ! wired.has( root ) ) {
					wired.set( root, wire( root ) );
				}
			} );
		};
		const observer = new element.ownerDocument.defaultView.MutationObserver(
			sweep
		);

		observer.observe( element, { childList: true, subtree: true } );
		sweep();

		return () => {
			observer.disconnect();
			wired.forEach( ( undo ) => undo() );
		};
	}, [ active ] );

	return ref;
}

/**
 * A carousel's arrows, as the site draws them.
 *
 * @param {Object} props          The props.
 * @param {Object} [props.labels] The words: `previous`, `next` (LABELS).
 * @param {Object} [props.icons]  The icons' markup: `previous`, `next` (ICONS).
 * @return {Element} The arrows.
 */
export function CarouselArrows( { labels = {}, icons = {} } ) {
	const words = { ...LABELS, ...labels };
	const drawn = { ...ICONS, ...icons };

	return h(
		'div',
		{ className: 'sugarcommerce-carousel__nav' },
		h( 'button', {
			type: 'button',
			className:
				'sugarcommerce-carousel__button sugarcommerce-carousel__prev',
			'aria-label': words.previous,
			'aria-disabled': 'true',
			dangerouslySetInnerHTML: { __html: drawn.previous },
		} ),
		h( 'button', {
			type: 'button',
			className:
				'sugarcommerce-carousel__button sugarcommerce-carousel__next',
			'aria-label': words.next,
			dangerouslySetInnerHTML: { __html: drawn.next },
		} )
	);
}

/**
 * A carousel's dots and autoplay button, as the site draws them; the dots
 * are counted from the row.
 *
 * @param {Object}  props          The props.
 * @param {boolean} props.dots     Whether it has dots.
 * @param {boolean} props.autoplay Whether it has the autoplay button.
 * @param {Object}  [props.labels] The words: `dots`, `dot`, `pause` (LABELS).
 * @param {Object}  [props.icons]  The icons' markup: `pause`, `play` (ICONS).
 * @return {Element|null} The row, or nothing.
 */
export function CarouselFoot( { dots, autoplay, labels = {}, icons = {} } ) {
	const ref = useRef();
	const [ count, setCount ] = useState( 0 );
	const words = { ...LABELS, ...labels };
	const drawn = { ...ICONS, ...icons };

	useEffect( () => {
		const root = ref.current?.parentElement;

		if ( ! root ) {
			return undefined;
		}

		const counted = () =>
			setCount(
				Array.from(
					root.querySelector( '.sugarcommerce-carousel__track' )
						?.children || []
				).filter( ( slide ) => slide.getClientRects().length > 0 )
					.length
			);
		const observer = new root.ownerDocument.defaultView.MutationObserver(
			counted
		);

		observer.observe( root, { childList: true, subtree: true } );
		counted();

		return () => observer.disconnect();
	}, [ dots ] );

	if ( ! dots && ! autoplay ) {
		return null;
	}

	return h(
		'div',
		{ className: 'sugarcommerce-carousel__foot', ref },
		autoplay &&
			h(
				'button',
				{
					type: 'button',
					className:
						'sugarcommerce-carousel__button sugarcommerce-carousel__play is-playing',
					'aria-label': words.pause,
				},
				h( 'span', {
					className: 'sugarcommerce-carousel__pause-icon',
					dangerouslySetInnerHTML: { __html: drawn.pause },
				} ),
				h( 'span', {
					className: 'sugarcommerce-carousel__play-icon',
					dangerouslySetInnerHTML: { __html: drawn.play },
				} )
			),
		dots &&
			h(
				'div',
				{
					className: 'sugarcommerce-carousel__dots',
					role: 'group',
					'aria-label': words.dots,
				},
				Array.from( { length: count }, ( _, index ) =>
					h( 'button', {
						key: index,
						type: 'button',
						className: 'sugarcommerce-carousel__dot',
						'aria-label': filled( words.dot, [ index + 1, count ] ),
					} )
				)
			)
	);
}

/**
 * The carousel's classes, for the element that is the carousel.
 *
 * @param {string}  arrows     Where its arrows go: `top`, `sides`, `none`.
 * @param {Object}  [has]      What else it has.
 * @param {boolean} [has.dots] Whether it has dots.
 * @param {boolean} [has.play] Whether it moves on by itself.
 * @return {string} The classes.
 */
export function carouselClasses( arrows, { dots = false, play = false } = {} ) {
	return [
		'sugarcommerce-carousel',
		`sugarcommerce-carousel--arrows-${ arrows || 'top' }`,
		dots && 'has-dots',
		play && 'has-autoplay',
	]
		.filter( Boolean )
		.join( ' ' );
}

/**
 * A block's spacing as CSS, as Carousel::gap() reads it: a preset's
 * custom property, or a length, and nothing that could close the rule.
 *
 * @param {string|Object|undefined} gap The `blockGap` style: a value, or one per side.
 * @return {string} The CSS; '' for none.
 */
export function gapOf( gap ) {
	const value = String(
		( gap && 'object' === typeof gap ? gap.left || gap.top : gap ) || ''
	).trim();
	const preset = value.match( /^var:preset\|spacing\|([a-z0-9-]+)$/i );

	if ( preset ) {
		return `var(--wp--preset--spacing--${ preset[ 1 ] })`;
	}

	return /^[a-z0-9.%()\s,+*\/-]+$/i.test( value ) ? value : '';
}
