<?php
/**
 * PHPUnit bootstrap.
 *
 * A library, not a plugin: there is no WordPress to load. What it asks of
 * WordPress is stubbed and recorded. Its HTML API (WP_HTML_Tag_Processor),
 * which wrap() rewrites the list with, is WordPress's own code and is read
 * from a WordPress on disk -- WP_CORE_DIR, the install this clone sits in,
 * or /tmp/wordpress (CI) -- and the tests that need it are skipped without
 * one.
 *
 * @package SugarCommerce\Carousel
 */

declare( strict_types=1 );

define( 'WP_CONTENT_DIR', dirname( __DIR__, 5 ) );

$carousel_core = array_values(
	array_filter(
		[ (string) getenv( 'WP_CORE_DIR' ), dirname( __DIR__, 6 ), '/tmp/wordpress' ],
		static fn( string $dir ): bool => '' !== $dir && is_file( rtrim( $dir, '/' ) . '/wp-includes/html-api/class-wp-html-tag-processor.php' )
	)
);

define( 'ABSPATH', [] !== $carousel_core ? rtrim( $carousel_core[0], '/' ) . '/' : '/srv/www/' );

if ( [] !== $carousel_core ) {
	foreach ( [ 'class-wp-html-attribute-token', 'class-wp-html-span', 'class-wp-html-text-replacement', 'class-wp-html-decoder', 'class-wp-html-tag-processor' ] as $carousel_file ) {
		require_once ABSPATH . 'wp-includes/html-api/' . $carousel_file . '.php';
	}

	require_once ABSPATH . 'wp-includes/class-wp-token-map.php';

	if ( is_file( ABSPATH . 'wp-includes/utf8.php' ) ) {
		require_once ABSPATH . 'wp-includes/utf8.php';
	}
	require_once ABSPATH . 'wp-includes/html-api/html5-named-character-references.php';
}

$GLOBALS['carousel_wp'] = [];

/**
 * Forget what a previous test asked WordPress for.
 *
 * @return void
 */
function carousel_reset(): void {
	$GLOBALS['carousel_wp'] = [
		'styles'   => [],
		'enqueued' => [],
		'modules'  => [],
		'state'    => [],
		'filters'  => [],
		'id'       => 0,
	];
}

carousel_reset();

function esc_attr( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' );
}

function esc_html( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' );
}

function __( $text, $domain = 'default' ) {
	return $text;
}

function _doing_it_wrong( ...$args ) {
}

function wp_kses_uri_attributes() {
	return [ 'action', 'cite', 'data', 'formaction', 'href', 'poster', 'src', 'xmlns' ];
}

function sanitize_html_class( $name ) {
	return (string) preg_replace( '/[^A-Za-z0-9_-]/', '', (string) $name );
}

function wp_unique_id( $prefix = '' ) {
	return $prefix . ( ++$GLOBALS['carousel_wp']['id'] );
}

function wp_json_encode( $data ) {
	return json_encode( $data );
}

function apply_filters( $hook, $value, ...$args ) {
	foreach ( $GLOBALS['carousel_wp']['filters'][ $hook ] ?? [] as $callback ) {
		$value = $callback( $value, ...$args );
	}

	return $value;
}

function wp_style_is( $handle, $status = 'enqueued' ) {
	return 'registered' === $status ? isset( $GLOBALS['carousel_wp']['styles'][ $handle ] ) : in_array( $handle, $GLOBALS['carousel_wp']['enqueued'], true );
}

function wp_register_style( $handle, $src, $deps = [], $ver = false, $media = 'all' ) {
	$GLOBALS['carousel_wp']['styles'][ $handle ] = $src;

	return true;
}

function wp_style_add_data( ...$args ) {
	return true;
}

function wp_enqueue_style( $handle ) {
	$GLOBALS['carousel_wp']['enqueued'][] = $handle;
}

function wp_register_script_module( $id, $src, $deps = [], $version = false ) {
	$GLOBALS['carousel_wp']['modules'][ $id ] = [
		'src' => $src,
		'deps' => $deps,
	];
}

function wp_enqueue_script_module( $id ) {
	$GLOBALS['carousel_wp']['enqueued'][] = 'module:' . $id;
}

function wp_interactivity_state( $store, $state = [] ) {
	$GLOBALS['carousel_wp']['state'][ $store ] = $state;

	return $state;
}

function wp_normalize_path( $path ) {
	return (string) preg_replace( '#/+#', '/', str_replace( '\\', '/', (string) $path ) );
}

function site_url( $path = '' ) {
	return 'https://example.test' . $path;
}

function content_url( $path = '' ) {
	return 'https://example.test/wp-content' . $path;
}

require_once dirname( __DIR__ ) . '/vendor/autoload.php';
