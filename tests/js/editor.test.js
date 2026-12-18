/**
 * The carousel's block editor half (assets/js/editor.js): the arrows and
 * the foot drawn as Carousel.php draws them, in the caller's words and
 * icons, the classes, a block's spacing read as the PHP reads it, and the
 * arrows wired to the row.
 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createElement as h, createRoot } from '@wordpress/element';
import { act } from 'react';

import {
	CarouselArrows,
	CarouselFoot,
	ICONS,
	carouselClasses,
	gapOf,
	wire,
} from '../../assets/js/editor.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The path an icon draws, however the page writes its markup.
 *
 * @param {Element|string} icon An element holding the icon, or its markup.
 * @return {string|null} The path's `d`.
 */
function pathOf( icon ) {
	const holder = document.createElement( 'div' );

	holder.innerHTML = 'string' === typeof icon ? icon : icon.innerHTML;

	return holder.querySelector( 'path' )?.getAttribute( 'd' ) ?? null;
}

/**
 * Draw an element into the page.
 *
 * @param {Object} element What to draw.
 * @return {Element} What holds it.
 */
function draw( element ) {
	const holder = document.createElement( 'div' );

	document.body.appendChild( holder );
	act( () => createRoot( holder ).render( element ) );

	return holder;
}

afterEach( () => {
	document.body.innerHTML = '';
} );

describe( 'drawn as the site draws it', () => {
	test( 'the arrows, in the caller’s words and icons', () => {
		const holder = draw(
			h( CarouselArrows, {
				labels: { previous: 'Previous products' },
				icons: { next: '<svg data-icon="mine"></svg>' },
			} )
		);
		const [ prev, next ] = holder.querySelectorAll( 'button' );

		expect( holder.firstChild.className ).toBe(
			'sugarcommerce-carousel__nav'
		);
		expect( prev.className ).toBe(
			'sugarcommerce-carousel__button sugarcommerce-carousel__prev'
		);
		expect( prev.getAttribute( 'aria-label' ) ).toBe( 'Previous products' );
		expect( prev.getAttribute( 'aria-disabled' ) ).toBe( 'true' );
		expect( pathOf( prev ) ).toBe( pathOf( ICONS.previous ) );
		expect( next.getAttribute( 'aria-label' ) ).toBe( 'Next' );
		expect( next.querySelector( 'svg' ).dataset.icon ).toBe( 'mine' );
	} );

	test( 'the foot: a play button with both icons, and a dot a card', () => {
		// jsdom lays nothing out: every card is drawn as shown.
		vi.spyOn( Element.prototype, 'getClientRects' ).mockReturnValue( [
			{},
		] );

		const holder = draw(
			h(
				'div',
				null,
				h(
					'ul',
					{ className: 'sugarcommerce-carousel__track' },
					h( 'li', null, 'A' ),
					h( 'li', null, 'B' ),
					h( 'li', null, 'C' )
				),
				h( CarouselFoot, {
					dots: true,
					autoplay: true,
					labels: { dot: '%1$d / %2$d' },
				} )
			)
		);

		const play = holder.querySelector( '.sugarcommerce-carousel__play' );

		expect( play.getAttribute( 'aria-label' ) ).toBe( 'Stop moving' );
		expect(
			pathOf(
				play.querySelector( '.sugarcommerce-carousel__pause-icon' )
			)
		).toBe( pathOf( ICONS.pause ) );
		expect(
			pathOf( play.querySelector( '.sugarcommerce-carousel__play-icon' ) )
		).toBe( pathOf( ICONS.play ) );

		const group = holder.querySelector( '.sugarcommerce-carousel__dots' );

		expect( group.getAttribute( 'role' ) ).toBe( 'group' );
		expect( group.getAttribute( 'aria-label' ) ).toBe(
			'Choose where to scroll to'
		);
		expect(
			Array.from( group.children, ( dot ) =>
				dot.getAttribute( 'aria-label' )
			)
		).toEqual( [ '1 / 3', '2 / 3', '3 / 3' ] );

		vi.restoreAllMocks();
	} );

	test( 'no foot with neither dots nor autoplay', () => {
		expect(
			draw( h( CarouselFoot, { dots: false, autoplay: false } ) )
				.innerHTML
		).toBe( '' );
	} );

	test( 'the classes say where the arrows go and what else it has', () => {
		expect( carouselClasses( 'sides' ) ).toBe(
			'sugarcommerce-carousel sugarcommerce-carousel--arrows-sides'
		);
		expect( carouselClasses( '', { dots: true, play: true } ) ).toBe(
			'sugarcommerce-carousel sugarcommerce-carousel--arrows-top has-dots has-autoplay'
		);
	} );
} );

describe( 'a block’s spacing, as Carousel::gap() reads it', () => {
	test( 'a preset, a length, across the row, and nothing else', () => {
		expect( gapOf( 'var:preset|spacing|40' ) ).toBe(
			'var(--wp--preset--spacing--40)'
		);
		expect( gapOf( ' 1.5rem ' ) ).toBe( '1.5rem' );
		expect( gapOf( { top: '8px', left: '24px' } ) ).toBe( '24px' );
		expect( gapOf( { top: '8px' } ) ).toBe( '8px' );
		expect( gapOf( '1rem;} body{display:none' ) ).toBe( '' );
		expect( gapOf( undefined ) ).toBe( '' );
	} );
} );

describe( 'wired to the row', () => {
	test( 'next brings the next card in; prev says there is no going back', () => {
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe() {}
				disconnect() {}
			}
		);

		document.body.innerHTML =
			'<div class="sugarcommerce-carousel"><div class="sugarcommerce-carousel__nav">' +
			'<button class="sugarcommerce-carousel__prev"></button><button class="sugarcommerce-carousel__next"></button></div>' +
			'<ul class="sugarcommerce-carousel__track"><li>A</li><li>B</li><li>C</li></ul></div>';

		const root = document.querySelector( '.sugarcommerce-carousel' );
		const track = root.querySelector( '.sugarcommerce-carousel__track' );
		const cards = Array.from( track.children );

		// A row 200 wide showing two cards of 100, the third past its end.
		Object.defineProperty( track, 'clientWidth', { value: 200 } );
		Object.defineProperty( track, 'scrollWidth', { value: 300 } );
		track.getBoundingClientRect = () => ( { left: 0, right: 200 } );
		track.scrollBy = vi.fn();
		cards.forEach( ( card, index ) => {
			card.getClientRects = () => [ {} ];
			card.getBoundingClientRect = () => ( {
				left: index * 100,
				right: index * 100 + 100,
				width: 100,
			} );
		} );

		const undo = wire( root );

		expect( root.classList.contains( 'is-ready' ) ).toBe( true );
		expect(
			root
				.querySelector( '.sugarcommerce-carousel__prev' )
				.getAttribute( 'aria-disabled' )
		).toBe( 'true' );
		expect(
			root
				.querySelector( '.sugarcommerce-carousel__next' )
				.getAttribute( 'aria-disabled' )
		).toBe( 'false' );

		root.querySelector( '.sugarcommerce-carousel__next' ).click();

		expect( track.scrollBy ).toHaveBeenCalledWith( {
			left: 200,
			behavior: 'smooth',
		} );

		undo();
		vi.unstubAllGlobals();
	} );
} );
