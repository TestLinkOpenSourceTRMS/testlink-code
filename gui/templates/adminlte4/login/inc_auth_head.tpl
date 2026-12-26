{*
TestLink Open Source Project - http://testlink.sourceforge.net/

@filesource inc_auth_head.tpl
Shared <head> of the authentication pages: login, sign up (firstLogin.php) and
lost password (lostPassword.php). One place, so the three pages cannot drift apart.

Parameter: pageTitle  text of the browser tab, "TestLink" is appended.
Use it right after the <html> tag:
  {include file='login/inc_auth_head.tpl' pageTitle=$labels.login}
*}
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{$pageTitle|escape} | TestLink</title>

  {* AdminLTE 4 dist (bundles Bootstrap 5.3.9) + FontAwesome 6 *}
  <link rel="stylesheet" href="{$adminlteHomeURL}css/adminlte.min.css">
  <link rel="stylesheet" href="{$fontawesomeHomeURL}/css/all.min.css">
  {* auth page card, header, footer (see "Auth pages" in gui/themes/adminlte4/css/testlink.css) *}
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/testlink.css?v=3">
  {* Consistent UI layer: opt in while the global switch is on. The card keeps its
     own brand layout; this layer aligns the form controls and buttons with the
     rest of the admin UI. *}
  {if $tlUiEnabled|default:false}
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/tl-ui.css?v=34">
  <script type="text/javascript">document.documentElement.classList.add('tl-ui');</script>
  {/if}
</head>
