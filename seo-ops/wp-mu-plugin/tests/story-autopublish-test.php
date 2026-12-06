<?php
/**
 * Offline check for virtuse-story-autopublish.php (no WordPress needed).
 * WordPress does not load mu-plugin subfolders, so this file never runs there.
 *
 *   php seo-ops/wp-mu-plugin/tests/story-autopublish-test.php [plugin.php] [old-plugin.php]
 *
 * Uses a real built SK story page as the template and renders a new SK story
 * whose body links to that template story (the 6 Dec 2026 case, post 15722).
 * With a second plugin path (e.g. the version before the fix) it also checks
 * that both render byte-identical pages for a body that links nowhere.
 * Exit code 0 = all checks passed.
 */

$here   = __DIR__;
$repo   = dirname( $here, 3 );
$plugin = isset( $argv[1] ) ? $argv[1] : dirname( $here ) . '/virtuse-story-autopublish.php';
$site   = $repo . '/Kimi_Agent_Virtuse%20MiCA%20Partners';
$tpl    = 'sk/stories/bitcoin-44500-po-rekordnej-kapitulacii/';

define( 'ABSPATH', sys_get_temp_dir() . '/vb-wp/' );
class WP_Error {
	public $code;
	public $msg;
	public function __construct( $code, $msg ) {
		$this->code = $code;
		$this->msg  = $msg;
	}
	public function get_error_message() {
		return $this->msg;
	}
}
function is_wp_error( $x ) { return $x instanceof WP_Error; }
function add_action() {}
function apply_filters( $tag, $v ) { return $v; }
function wp_kses_post( $s ) { return $s; }
function wp_strip_all_tags( $s ) { return strip_tags( $s ); }
function wp_json_encode( $d, $f = 0 ) { return json_encode( $d, $f ); }
function get_the_title( $p ) { return $p->post_title; }
function has_excerpt( $p ) { return '' !== $p->post_excerpt; }
function get_post_thumbnail_id( $p ) { return 0; }

require $plugin;
// A second version (e.g. the one before the fix) is loaded under other names.
if ( isset( $argv[2] ) ) {
	$src = str_replace( array( 'vb_autostory', 'VB_AUTOSTORY' ), array( 'vb_oldstory', 'VB_OLDSTORY' ), file_get_contents( $argv[2] ) );
	eval( '?>' . $src );
}

function story_post( $case, $tpl ) {
	$link = 'linked' === $case
		? '<p>Pred týždňom sme písali o <a href="https://virtuse.com/' . $tpl . '">kapitulácii pri 44 500 USD</a>, aj s cenou $44,500 a \\1 $1.</p>'
		: '<p>Päť grafov, žiadny odkaz na iný príbeh. Cena $44,500 a \\1 $1.</p>';
	return (object) array(
		'ID'                => 15722,
		'post_type'         => 'post',
		'post_name'         => 'pat-grafov-toto-vyzera-ako-kazde-dno',
		'post_title'        => 'Päť grafov: toto vyzerá ako každé dno',
		'post_excerpt'      => 'Krátky dek.',
		'post_content'      => "<h2>Graf 1</h2>\n" . $link . "\n<div class=\"wp-block-image\"><img src=\"x.png\" alt=\"\"></div>",
		'post_date_gmt'     => '2026-12-06 17:50:00',
		'post_modified_gmt' => '2026-12-06 17:50:42',
	);
}

/* Driver. */
$fail = 0;
function check( $ok, $what ) {
	global $fail;
	echo ( $ok ? 'ok   ' : 'FAIL ' ) . $what . "\n";
	if ( ! $ok ) {
		$fail++;
	}
}

function make_root( $site, $tpl, $mutate = null ) {
	$root = sys_get_temp_dir() . '/vb-autostory-' . bin2hex( random_bytes( 4 ) );
	mkdir( $root . '/stories', 0777, true );
	mkdir( $root . '/' . $tpl, 0777, true );
	touch( $root . '/article.html' );
	$html = file_get_contents( $site . '/' . $tpl . 'index.html' );
	if ( $mutate ) {
		$html = $mutate( $html );
	}
	file_put_contents( $root . '/' . $tpl . 'index.html', $html );
	return $root;
}

function render( $fn, $root, $case ) {
	global $tpl;
	$r = $fn( story_post( $case, $tpl ), 'sk', 'sk/stories/pat-grafov-toto-vyzera-ako-kazde-dno/', $root );
	return is_wp_error( $r ) ? 'WP_ERROR: ' . $r->get_error_message() : $r;
}

function body_of( $html ) {
	return preg_match( '/<div class="story-body" id="articleBody"[^>]*>(.*?)<\/div>\s*<!-- STORIES-RELATED:START -->/s', $html, $m ) ? $m[1] : null;
}

$root = make_root( $site, $tpl );

// 1. The 6 Dec case: the body links to the template story.
$out  = render( 'vb_autostory_render', $root, 'linked' );
$body = body_of( $out );
check( 0 !== strpos( $out, 'WP_ERROR' ), 'body linking to the template story renders (' . strtok( $out, "\n" ) . ')' );
check( null !== $body && false !== strpos( $body, 'https://virtuse.com/' . $tpl ), 'the link to the template story is kept in the body' );
check( false !== strpos( $body, '$44,500 a \\1 $1' ), 'body text with $ and backslashes is copied verbatim' );
check( substr_count( $out, $tpl ) === substr_count( (string) $body, $tpl ), 'template path appears nowhere outside the body' );
check( false !== strpos( $out, 'data-story="sk/stories/pat-grafov-toto-vyzera-ako-kazde-dno/"' ), 'data-story is the new folder' );
check( false !== strpos( $out, '<link rel="canonical" href="https://virtuse.com/sk/stories/pat-grafov-toto-vyzera-ako-kazde-dno/">' ), 'canonical is the new URL' );
check( false !== strpos( $out, 'utm_source=sk-pat-grafov-toto-vyzera-ako-kazde-dno&amp;' ), 'Brief CTA names the new story' );
check( 0 === strpos( $out, "<!DOCTYPE html>\n<!-- vb-autostory -->" ), 'marker comment written' );
check( false === strpos( $out, 'vb-autostory-body-' ), 'no body placeholder left' );

// 2. The guard still fires when the template path survives outside the body.
$bad = make_root(
	$site,
	$tpl,
	function ( $h ) use ( $tpl ) {
		return str_replace( '</head>', '<meta name="vb-test" content="https://virtuse.com/' . $tpl . "\">\n</head>", $h );
	}
);
$out = render( 'vb_autostory_render', $bad, 'plain' );
check( 0 === strpos( $out, 'WP_ERROR: Template story path still present (' . $tpl . ')' ), 'leftover template path in the head is still refused' );

// 3. Optional: same output as another plugin version for a body without such a link.
if ( isset( $argv[2] ) ) {
	$a = render( 'vb_autostory_render', $root, 'plain' );
	$b = render( 'vb_oldstory_render', $root, 'plain' );
	check( 0 !== strpos( $a, 'WP_ERROR' ) && $a === $b, 'output identical to ' . basename( $argv[2] ) . ' for a body without template links' );
	$old = render( 'vb_oldstory_render', $root, 'linked' );
	echo 'info ' . basename( $argv[2] ) . ' on the linked body: ' . strtok( $old, "\n" ) . "\n";
}

echo $fail ? "\n$fail check(s) failed\n" : "\nall checks passed\n";
exit( $fail ? 1 : 0 );
