{*
TestLink Open Source Project - http://testlink.sourceforge.net/
@filesource DataTables.inc.tpl
@param DataTablesSelector
@param DataTablesLengthMenu



 each piece of path provides indication of:
 - the configuration choices
 - version of each addon/plugin
 
 jszip-2.5.0         ---> JSZip
 dt-1.10.20          ---> DataTable version
 af-2.3.4            ---> AutoFill
 b-1.6.1             ---> Buttons
 b-colvis-1.6.1      ---> Column Visibility
 b-html5-1.6.1       ---> HMTL5 export
 b-print-1.6.1       ---> Print view
 cr-1.5.2            ---> Column Reorder
 fc-3.3.0            ---> Fixed Colums
 fh-3.1.6            ---> Fixed Header
 kt-2.5.1            ---> Key Table
 r-2.2.3             ---> Responsive
 rg-1.1.1            ---> Row Grouping
 rr-1.2.6            ---> Row Reorder
 sc-2.0.1            ---> Scroller
 sl-1.3.1            ---> Select 

*}

{* 
   this links has been generated using 
   https://datatables.net/download/index

   - styling framework
   DataTable

*}

{*
 @20220828 
 each piece of path provides indication of:
 - the configuration choices
 - version of each addon/plugin
 
 dt-1.10.20          ---> DataTable version
 
 af-2.3.4            ---> AutoFill
 b-1.6.1             ---> Buttons
 b-colvis-1.6.1      ---> Column Visibility
 b-html5-1.6.1       ---> HMTL5 export
 b-print-1.6.1       ---> Print view
 cr-1.5.2            ---> Column Reorder
 fc-3.3.0            ---> Fixed Colums
 fh-3.1.6            ---> Fixed Header
 jszip-2.5.0         ---> JSZip
 kt-2.5.1            ---> Key Table
 r-2.2.3             ---> Responsive
 rg-1.1.1            ---> Row Grouping
 rr-1.2.6            ---> Row Reorder
 sc-2.0.1            ---> Scroller
 sl-1.3.1            ---> Select 


Examples of styling

styling framework -> Bootstrap 3.3.7
https://cdn.datatables.net/v/bs/dt-1.12.1/datatables.min.css -> /v/bs in url means BootStrap styling

styling framework -> Bootstrap 4.6.0
https://cdn.datatables.net/v/bs4/dt-1.12.1/datatables.min.css -> /v/bs4 in url means BootStrap styling

styling framework -> Bootstrap 5.1.3
https://cdn.datatables.net/v/bs5/dt-1.12.1/datatables.min.css -> /v/bs5 in url means BootStrap styling

styling framework -> DataTables' default styling -> v1.12.1
https://cdn.datatables.net/v/dt/dt-1.12.1/datatables.min.css -> /v/dt in url means DataTable  styling


ATTENTION changes in sort icons on 1.12.0 and +
Sorting icons now are UTF-8 character based rather than using external images and are consistent across the different styling libraries

*}

{*
 @2026 Phase 4 (adminlte4): the <link>/<script> below point at the VENDORED
 DataTables 1.13.11 (BS5 styling package) in third_party/datatables/1.13.11/
 (tools/dt-vendor.ps1, pinned in docs/adminlte4-pinned-versions.md) instead of
 the CDN BS3 build. This keeps the adminlte4 theme offline-safe and avoids the
 BS3/BS5 wrapper-class clash; the dashio/default trees still use the CDN build.
 Phase 4.2: the bundle is re-vendored WITHOUT the Select extension - the CDN's
 sl-2.1.0 (Select 2.x) is a DataTables-2-only extension that throws
 'p.type is not a function' on the 1.13 core at load time; TestLink does not use
 the Select API (verified). If Select is ever needed, use the DT1-compatible
 sl-1.x series (1.4.x, like the default theme), never sl-2.x.
*}

<link rel="stylesheet" type="text/css" href="{$basehref}third_party/datatables/1.13.11/datatables.min.css"/>
<script type="text/javascript" src="{$basehref}third_party/datatables/1.13.11/datatables.min.js"></script>

<script type="text/javascript" 
  src="{$basehref}third_party/DataTables.mjhasbach/dataTables.conditionalPaging.js"></script>


{if $DataTablesSelector != ''}
  {* 
    To avoid issues due to do initialization multiple times 
    See projectView.tpl.
  *}

  <script type="text/javascript" language="javascript" class="init">
  $(document).ready(function() {
    $('{$DataTablesSelector}').DataTable(
      { "lengthMenu": [ {$DataTablesLengthMenu} ],
        "stateSave": true, 
        "conditionalPaging": true
      });
  } );
  </script>
{/if}  