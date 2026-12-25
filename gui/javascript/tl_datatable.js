/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * @filesource  tl_datatable.js
 *
 * TLDataTable: draws the tables prepared by the PHP class tlDataTable
 * (lib/functions/dttable.class.php) with jQuery DataTables 1.13 (BS5 styling,
 * vendored in third_party/datatables/1.13.11). It replaces the Ext JS grid that
 * inc_ext_table.tpl built from tlExtTable.
 *
 * HOW THE PIECES TALK
 *   PHP  tlDataTable::renderHeadSection()  prints
 *          (window.TLDataTableQueue = window.TLDataTableQueue || []).push({tableID, columns, data, config});
 *   JS   this file replaces that array by an object with its own push(), and builds
 *        every table that was already queued and every table queued later.
 *        => it does not matter if the data or this script comes first in the page.
 *
 * WHAT YOU GET (the Ext features, same names on the toolbar)
 *   - groups with a header "Column title: value (N Items)", click to collapse/expand
 *   - Expand/Collapse Groups, Show all Columns, Reset to Default State, Refresh, Reset Filters
 *   - one filter box per column (second header row)
 *   - sort by clicking a header; SHIFT + click adds more sort columns (MultiSort)
 *   - the layout (sort, hidden columns, filters) is remembered in the browser (localStorage)
 *   - optional CSV / Excel export (config.toolbar.export)
 *
 * SAFETY: cell text from PHP is PLAIN TEXT. Every cell is escaped here before it is
 * put in the page (renderers must use TLDataTable.esc()). Nothing from the data is ever
 * written as HTML.
 *
 * PUBLIC API
 *   TLDataTable.setLabels({...})          translated texts (see "labels" below)
 *   TLDataTable.get(tableID)              the instance of a table (or undefined)
 *   TLDataTable.renderers / .sortTypes    registries used by column types (addCustomBehaviour in PHP)
 *   TLDataTable.esc(text)                 HTML-escape helper for renderers
 *   instance.expandAll() collapseAll() toggleAllGroups() showAllColumns()
 *   instance.resetState() resetFilters() refresh() destroy()   instance.dt = the DataTables API
 *
 * EVENTS (native CustomEvent, bubbling, fired on the <table> element)
 *   'tl-dt-ready'   {tableID}                    the table is built
 *   'tl-dt-detail'  {tableID, id}                the "+" button of a detailLink cell was clicked
 *   'tl-dt-action'  {tableID, action, args, row} an in-cell action icon / checkbox was used
 *                                              (rowActions / checkAction cells; the page owns the
 *                                              handler - no javascript: URLs, ever)
 *
 * COLUMN TYPES (set via addCustomBehaviour in PHP; render/sort names below)
 *   'text'        -> renderers.columnWrap          (long text wraps)
 *   (event view)  -> renderers.detailLink          (text + "+" button -> tl-dt-detail)
 *   'status'      -> renderers.status + sortTypes.byCodeOrder   (execution status, maps.status_*)
 *   'priority'    -> renderers.codeLabel + sortTypes.byLabelOrder (maps.prio_*)
 *   'importance'  -> renderers.codeLabel + sortTypes.byLabelOrder (maps.importance_*)
 *   'oneZero'     -> renderers.oneZeroImage         (1 -> checked image, maps.checked_img)
 *   'actions'     -> renderers.rowActions           (cell.action -> tl-dt-action icons)
 *   'check'       -> renderers.checkAction          (checkbox column, e.g. disableUser)
 *   numeric sort  -> sortTypes.numeric              (metricsDashboard asInt/asFloat)
 * The label/order maps come from the table config (tlDataTable::$maps), NOT globals.
 *
 * Needs: jQuery, DataTables 1.13 + RowGroup (+ Buttons/colvis for the column chooser,
 * Buttons/html5 + JSZip for export). Font Awesome 6 for the toolbar icons.
 * @see docs/PLAN_adminlte4_datatables_eventviewer.md
 */
(function (win, doc) {
  'use strict';

  if (win.TLDataTable && win.TLDataTable.__loaded) { return; }

  var $ = win.jQuery;
  if (!$) {
    if (win.console) { win.console.error('TLDataTable: jQuery must be loaded before tl_datatable.js'); }
    return;
  }
  var instances = {};
  var renderers = {};
  var sortTypes = {};

  /* Default (English) texts. inc_dt_table.tpl overrides them with the localized ones. */
  var labels = {
    expandCollapseGroups: 'Expand/Collapse Groups',
    showAllColumns: 'Show all Columns',
    showAllColumnsTip: 'Show all Columns (if hidden)',
    defaultState: 'Reset to Default State',
    refresh: 'Refresh',
    resetFilters: 'Reset Filters',
    colvis: 'Columns',
    multisort: 'MultiSort',
    multisortTip: 'To sort by several columns: hold SHIFT and click the column headers.',
    item: 'Item',
    items: 'Items',
    empty: 'No data available',
    noMatch: 'No matching records found',
    search: 'Search',
    filter: 'Filter',
    showDetails: 'Show details',
    exportCsv: 'CSV',
    exportExcel: 'Excel'
  };

  /* ------------------------------------------------------------------ utils */

  function str(v) { return (v === undefined || v === null) ? '' : String(v); }

  function esc(v) {
    return str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                 .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function escRegExp(v) { return str(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function isObj(v) { return v !== null && typeof v === 'object'; }

  /* One cell has several faces: display / sort / filter (see tlDataTable::cell()). */
  function face(cell, kind) {
    if (!isObj(cell)) { return cell; }
    if (kind === 'sort') { return cell.sort !== undefined ? cell.sort : cell.display; }
    if (kind === 'filter') { return cell.filter !== undefined ? cell.filter : cell.display; }
    return cell.display;
  }

  /* An array face (cell.status / cell.action). PHP sends them as real JSON objects;
     tolerate a JSON string too (defensive). Returns the array, or null. */
  function faceArray(cell, kind) {
    if (!isObj(cell)) { return null; }
    var v = cell[kind];
    if (!v) { return null; }
    if ($.isArray(v)) { return v; }
    if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } }
    return null;
  }

  function fail(id, msg) {
    if (win.console && win.console.error) { win.console.error('TLDataTable[' + id + ']: ' + msg); }
    var $t = $('#' + id);
    if ($t.length) {
      $t.replaceWith($('<div class="alert alert-danger" role="alert"></div>').text('TLDataTable: ' + msg));
    }
  }

  function fire(el, name, detail) {
    try { el.dispatchEvent(new win.CustomEvent(name, { bubbles: true, detail: detail })); } catch (e) { /* old browser */ }
  }

  /* ------------------------------------------------------------- renderers */
  /* A renderer gets the PLAIN text and returns HTML. It MUST escape with TLDataTable.esc(). */

  // Same name as the Ext renderer: long text wraps.
  renderers.columnWrap = function (text) {
    return '<div class="tl-dt-wrap">' + esc(text) + '</div>';
  };

  // Text with a "+" button in front (the event viewer description). The id travels in cell.detail.
  renderers.detailLink = function (text, cell) {
    var id = isObj(cell) ? cell.detail : undefined;
    var btn = '';
    if (id !== undefined && id !== null && id !== '') {
      btn = '<button type="button" class="btn btn-link btn-sm p-0 me-1 tl-dt-detail" data-detail-id="' + esc(id) + '"' +
            ' title="' + esc(labels.showDetails) + '" aria-label="' + esc(labels.showDetails) + '">' +
            '<i class="fa-solid fa-square-plus" aria-hidden="true"></i></button>';
    }
    return '<div class="tl-dt-wrap">' + btn + '<span class="tl-dt-text">' + esc(text) + '</span></div>';
  };

  function actionButton(a) {
    var icoCls = 'fa-solid fa-ellipsis';
    if (a.icon) { icoCls = a.icon; }
    if (a.cssClass) { icoCls += ' ' + a.cssClass; }
    return '<button type="button" class="btn btn-link btn-sm p-0 me-1 tl-dt-action" ' +
           'data-action="' + esc(a.id) + '" data-args="' + esc(JSON.stringify(a.args || {})) + '" ' +
           'data-row="' + (a.row === undefined ? '' : esc(a.row)) + '" ' +
           'title="' + esc(a.title || '') + '" aria-label="' + esc(a.title || a.id) + '">' +
           (a.label ? esc(a.label) : '<i class="' + esc(icoCls) + '" aria-hidden="true"></i>') + '</button>';
  }

  // A multi line cell where every line has its own icons: each action carries 'line' (0 based).
  // 'lineClass' (on any action of the line) colours the leading "[...]" tag of that line.
  renderers.actionLines = function (text, cell) {
    var list = faceArray(cell, 'action') || [];
    return String(text).split('\n').map(function (line, n) {
      var btns = '', cls = '';
      list.forEach(function (a) {
        if (a.line !== n) { return; }
        btns += actionButton(a);
        if (a.lineClass) { cls = a.lineClass; }
      });
      var m = /^(\[[^\]]*\])(.*)$/.exec(line);
      var body = (cls && m) ? '<span class="' + esc(cls) + '">' + esc(m[1]) + '</span>' + esc(m[2]) : esc(line);
      return '<div class="tl-dt-wrap tl-dt-line">' + btns + '<span class="tl-dt-text">' + body + '</span></div>';
    }).join('');
  };

  // A cell holding one or more action icons (cell.action = [{id,title,icon,cssClass,active,label}]).
  // An action with a 'label' is drawn as a text link AFTER the cell text (no icon).
  // Each icon is a real <button> that fires a 'tl-dt-action' CustomEvent on click - never a
  // javascript: URL. Used for the per-row history/exec/edit icons (G1) and the generic actions.
  renderers.rowActions = function (text, cell) {
    var list = faceArray(cell, 'action');
    if (!list || !list.length) { return esc(text); }
    var html = '', after = '';
    for (var i = 0; i < list.length; i++) {
      var a = list[i], btn = actionButton(a);
      if (a.label) { after += ' ' + btn; } else { html += btn; }
    }
    var txt = (text === undefined || text === null || String(text) === '')
              ? '' : '<span class="tl-dt-text">' + esc(text) + '</span>';
    return '<div class="tl-dt-wrap tl-dt-actions">' + html + txt + after + '</div>';
  };

  // An array of safe links (cell.links = [{href, text, title}]): in-app links
  // (same-origin, navigate in the same tab - the Ext behaviour) and absolute
  // tracker URLs (new tab). Only http/https/relative URLs become anchors
  // (never javascript:/data:); plain text is escaped.
  renderers.links = function (text, cell) {
    var list = faceArray(cell, 'links');
    if (!list || !list.length) { return esc(text); }
    var html = [];
    for (var i = 0; i < list.length; i++) {
      var l = isObj(list[i]) ? list[i] : { text: str(list[i]) };
      var href = String(l.href === undefined || l.href === null ? '' : l.href).replace(/^\s+|\s+$/g, '');
      var label = (l.text === undefined || l.text === null || String(l.text) === '') ? href : String(l.text);
      if (!href || !/^(https?:\/\/|\/|lib\/|[^:]+$)/i.test(href) || /^\s*(javascript|data|vbscript):/i.test(href)) {
        html.push(esc(label));
        continue;
      }
      // same-origin links navigate in the same tab (basehref is an absolute
      // URL, so compare origins rather than guessing from the scheme);
      // anything cross-origin (tracker links) opens in a new tab.
      var internal = false;
      try { internal = new URL(href, win.location.href).origin === win.location.origin; } catch (e) { internal = false; }
      var nav = internal ? '' : ' target="_blank" rel="noopener noreferrer"';
      html.push('<a href="' + esc(href) + '"' + nav +
                (l.title ? ' title="' + esc(l.title) + '"' : '') + '>' + esc(label) + '</a>');
    }
    return '<div class="tl-dt-wrap">' + html.join('<br>') + '</div>';
  };

  // Execution status: the cell carries {status:{value,cssClass}}. When the cell
  // has a non-empty display text (PHP puts the full "Label (vN)" here) that text
  // is shown; otherwise the label comes from this.maps.status_label via the code
  // (replaces the old global status_code_label). Unknown code -> the code itself.
  // The cell may also carry action icons (C4: the per-build exec button,
  // 'openExec'); they are drawn in front of the label, like the rowActions icons.
  renderers.status = function (text, cell) {
    var st = isObj(cell) ? (cell.status || {}) : {};
    var code = st.value !== undefined ? st.value : text;
    var hasText = (text !== undefined && text !== null && String(text) !== '');
    var label = hasText ? text
                 : (this.maps.status_label && this.maps.status_label[code] !== undefined
                    ? this.maps.status_label[code] : str(code));
    var cls = st.cssClass ? ' class="' + esc(st.cssClass) + '"' : '';
    var acts = isObj(cell) ? faceArray(cell, 'action') : null;
    var btns = '';
    if (acts) { for (var i = 0; i < acts.length; i++) { btns += actionButton(acts[i]); } }
    return '<div class="tl-dt-wrap">' + btns + '<span' + cls + '>' + esc(label) + '</span></div>';
  };

  // Generic label-map renderer (priority / importance). cell.code -> text via
  // this.maps[labelKey]; the labelKey comes from the column 'type' (see addCustomBehaviour).
  // The PHP class registers e.g. addCustomBehaviour('priority', {render:'codeLabel', sort:'byLabelOrder'})
  // and the column carries type 'priority'; the renderer picks the map by that type.
  renderers.codeLabel = function (text, cell, row, colId, type) {
    var key = (type === 'priority') ? 'prio' : (type || 'priority');
    var map = this.maps[key + '_label'];
    var code = isObj(cell) && cell.code !== undefined ? cell.code : text;
    return esc(map && map[code] !== undefined ? map[code] : str(code));
  };

  // 1 -> a checked image, anything else -> empty (the old oneZeroImageRenderer).
  renderers.oneZeroImage = function (text, cell) {
    var v = isObj(cell) && cell.code !== undefined ? cell.code : text;
    if (String(v) === '1' || v === 1) {
      return '<img src="' + esc(this.maps.checked_img || '') + '" alt="1" class="tl-dt-checked" />';
    }
    return '';
  };

  // A checkbox column (G2, usersView 'disableUser'). Checked state from cell.action.active;
  // clicking fires 'tl-dt-action' with action=column.action.id. Rights are checked in PHP.
  renderers.checkAction = function (text, cell) {
    var act = faceArray(cell, 'action');
    var id = act && act[0] ? act[0].id : 'toggle';
    var checked = act && act[0] ? !!act[0].active : false;
    var arg = act && act[0] ? (act[0].args || {}) : {};
    return '<input type="checkbox" class="tl-dt-check" ' +
           'data-action="' + esc(id) + '" data-args="' + esc(JSON.stringify(arg)) + '" ' +
           (checked ? 'checked ' : '') + 'aria-label="' + esc(labels.filter || 'toggle') + '"/>';
  };

  /* ------------------------------------------------------------------- sort types */
  /* A sort type gets the sort face and returns a value to compare. Numbers compare
     numerically, so mapping a code to its order position sorts statuses/priorities
     in the configured order (replaces statusCompare / asInt / asFloat). */

  // status: cell.status.value -> position in this.maps.status_order (unknown -> big number).
  sortTypes.byCodeOrder = function (value, cell) {
    var code = isObj(cell) && cell.status ? cell.status.value : value;
    var map = this.maps.status_order || {};
    return map[code] !== undefined ? map[code] : 999999;
  };

  // priority/importance: cell.code -> position in this.maps[<type>_order].
  sortTypes.byLabelOrder = function (value, cell, row, colId, type) {
    var key = (type === 'priority') ? 'prio' : (type || 'priority');
    var code = isObj(cell) && cell.code !== undefined ? cell.code : value;
    var map = this.maps[key + '_order'] || {};
    return map[code] !== undefined ? map[code] : 999999;
  };

  // plain numeric sort (metricsDashboard asInt/asFloat): parse the sort face as a number.
  sortTypes.numeric = function (value) {
    var n = Number(value);
    return isFinite(n) ? n : 0;
  };

  /* ------------------------------------------------------------- instance */

  function Table(item) {
    this.id = item.tableID;
    this.cols = item.columns || [];
    this.data = item.data || [];
    this.cfg = item.config || {};
    this.cfg.toolbar = this.cfg.toolbar || {};
    this.maps = this.cfg.maps || {};   // status/prio/importance label+order maps (see tlDataTable::$maps)
    this.collapsed = {};        // 'g:<group text>' -> true
    this.groupIdx = -1;
    this.sortIdx = -1;
    this.defaultVisible = [];
    this.dt = null;
    this.$table = null;
    this.$filterRow = null;
    this.numFilters = {};        // data-col -> {op, n}  active numeric filters
    this.numFilterFn = null;     // this table's $.fn.dataTable.ext.search callback
  }

  Table.prototype.colIndexById = function (colId) {
    for (var i = 0; i < this.cols.length; i++) {
      if (this.cols[i].id === colId) { return i; }
    }
    return -1;
  };

  // 'num' if every sort value is a number (timestamps), else 'string': stops DataTables from
  // "guessing" (it would treat text that contains < as HTML and strip it while sorting).
  Table.prototype.guessType = function (i) {
    // an unorderable column (e.g. the disableUser checkbox) is never numeric-typed
    if (this.cols[i] && this.cols[i].orderable === false) { return 'string'; }
    for (var r = 0; r < this.data.length; r++) {
      if (typeof face(this.data[r][i], 'sort') !== 'number') { return 'string'; }
    }
    return this.data.length ? 'num' : 'string';
  };

  Table.prototype.groupNames = function () {
    var seen = {}, out = [], gi = this.groupIdx;
    if (gi < 0) { return out; }
    for (var r = 0; r < this.data.length; r++) {
      var g = str(face(this.data[r][gi], 'display'));
      if (!seen['g:' + g]) { seen['g:' + g] = true; out.push(g); }
    }
    return out;
  };

  Table.prototype.buildColumnDefs = function () {
    var self = this;
    return this.cols.map(function (col, i) {
      var rnd = col.render ? renderers[col.render] : null;
      var srt = col.sortType ? sortTypes[col.sortType] : null;
      if (col.render && !rnd && win.console) { win.console.warn('TLDataTable[' + self.id + ']: unknown renderer ' + col.render); }
      var def = {
        data: null,
        defaultContent: '',
        name: col.id,
        type: self.guessType(i),
        visible: self.defaultVisible[i],
        orderable: col.orderable !== false,
        render: function (unused, type, row) {
          var cell = row[i];
          switch (type) {
            case 'sort':
            case 'type':
              var s = face(cell, 'sort');
              // the column 'type' (e.g. 'priority') lets a sort type pick its order map
              return srt ? srt.call(self, s, cell, row, col.id, col.type) : s;
            case 'filter':
              return str(face(cell, 'filter'));
            default: // 'display' and export
              var text = str(face(cell, 'display'));
              var html = rnd ? rnd.call(self, text, cell, row, col.id, col.type) : esc(text);
              if (isObj(cell) && cell.cssClass) { html = '<span class="' + esc(cell.cssClass) + '">' + html + '</span>'; }
              return html;
          }
        }
      };
      if (col.width !== null && col.width !== undefined) { def.width = col.width + '%'; }
      return def;
    });
  };

  // Two header rows: titles (sorting) + one filter box per column. DataTables keeps both rows
  // aligned when columns are hidden because it is given the finished markup (orderCellsTop).
  Table.prototype.buildHead = function () {
    var self = this;
    var $thead = $('<thead></thead>');
    var $r1 = $('<tr></tr>');
    var $r2 = this.cfg.columnFilters ? $('<tr class="tl-dt-filters"></tr>') : null;
    this.cols.forEach(function (col, i) {
      $r1.append($('<th scope="col"></th>').text(col.title));
      if ($r2) {
        var $th = $('<th class="tl-dt-filter-cell"></th>');
        var f = col.filter || { type: 'string' };
        var aria = labels.filter + ': ' + col.title;
        if (f.type === 'string' || f.type === 'numeric') {
          $th.append($('<input type="search" class="form-control form-control-sm tl-dt-filter" autocomplete="off">')
            .attr({ 'aria-label': aria, placeholder: labels.filter, 'data-col': i, 'data-numeric': f.type === 'numeric' ? 1 : 0 }));
        } else if (f.type === 'list') {
          var $sel = $('<select class="form-select form-select-sm tl-dt-filter"></select>').attr({ 'aria-label': aria, 'data-col': i, 'data-list': 1 });
          $sel.append($('<option value=""></option>'));
          (f.options || []).forEach(function (o) {
            var v = $.isArray(o) ? o[1] : o;      // [code, text] pairs or plain texts
            $sel.append($('<option></option>').attr('value', v).text(v));
          });
          $th.append($sel);
        }
        $r2.append($th);
      }
    });
    $thead.append($r1);
    if ($r2) { $thead.append($r2); this.$filterRow = $r2; }
    this.$table.empty().append($thead);
  };

  Table.prototype.bindFilters = function () {
    var self = this, timer = null;
    if (!this.$filterRow) { return; }
    function apply($el) {
      var i = parseInt($el.attr('data-col'), 10), v = $.trim($el.val() || '');
      if ($el.attr('data-list')) {
        self.dt.column(i).search(v ? '^' + escRegExp(v) + '$' : '', true, false);
      } else if ($el.attr('data-numeric') === '1') {
        // numeric filter: keep rows whose numeric sort face satisfies "<n", ">n", ">=n",
        // "<=n" or "n".  DataTables 1.x has no per-cell search(fn) predicate, so the
        // active filters live in this.numFilters and are applied by a single
        // $.fn.dataTable.ext.search callback (see applyNumericFilters), then return
        // (that method draws; do not also run the trailing self.dt.draw()).
        var m = /^([<>]=?|=)?(.*)$/.exec(v || ''), op = m[1] || '', n = parseFloat(m[2]);
        if (v && !isNaN(n)) { self.numFilters[i] = { op: op, n: n }; } else { delete self.numFilters[i]; }
        self.applyNumericFilters();
        return;
      } else {
        self.dt.column(i).search(v, false, false);   // plain (regex off, smart off), case-insensitive substring (like the Ext filter), not word search
      }
      self.dt.draw();
    }
    this.$filterRow.on('input change', '.tl-dt-filter', function () {
      var $el = $(this);
      if ($el.is('select')) { apply($el); return; }
      clearTimeout(timer);
      timer = setTimeout(function () { apply($el); }, 200);
    });
    // never let a click in a filter box reach the sorting handler
    this.$filterRow.on('click', function (e) { e.stopPropagation(); });
  };

  // Apply this table's numeric filters.  DataTables 1.x has no per-row column
  // search(fn) predicate, so each table with an active numeric filter registers ONE
  // callback in the GLOBAL $.fn.dataTable.ext.search array; the callback is a no-op
  // for any other table (matched by table node) and keeps a row only if that row
  // satisfies every numeric filter this table currently has.  Re-registering on each
  // change keeps the single callback in sync and drops it when all filters clear.
  Table.prototype.applyNumericFilters = function () {
    var self = this, myTable = this.$table[0], ext = $.fn.dataTable.ext.search;
    if (self.numFilterFn) { var ix = ext.indexOf(self.numFilterFn); if (ix >= 0) { ext.splice(ix, 1); } self.numFilterFn = null; }
    var has = false; for (var k in self.numFilters) { has = true; break; }
    if (has) {
      self.numFilterFn = function (settings) {
        if (settings.nTable !== myTable) { return true; }
        var rowData = arguments[3];   // (settings, filterData, dataIndex, row, displayIndex)
        for (var col in self.numFilters) {
          var f = self.numFilters[col], x = parseFloat(face(rowData[col], 'sort'));
          if (isNaN(x)) { return false; }
          var keep;
          switch (f.op) {
            case '<':  keep = x <  f.n; break;
            case '>':  keep = x >  f.n; break;
            case '<=': keep = x <= f.n; break;
            case '>=': keep = x >= f.n; break;
            default:   keep = x === f.n;
          }
          if (!keep) { return false; }
        }
        return true;
      };
      ext.push(self.numFilterFn);
    }
    self.dt.draw();
  };

  // put the saved column searches (state) back into the boxes
  Table.prototype.syncFilterInputs = function (api) {
    // api is passed by initComplete: at that moment this.dt is not assigned yet
    var self = this;
    api = api || this.dt;
    if (!this.$filterRow) { return; }
    this.$filterRow.find('.tl-dt-filter').each(function () {
      var $el = $(this), s = api.column(parseInt($el.attr('data-col'), 10)).search();
      if ($el.attr('data-list')) { s = s.replace(/^\^/, '').replace(/\$$/, '').replace(/\\(.)/g, '$1'); }
      $el.val(s);
    });
  };

  /* ---------------------------------------------------------- group handling */

  Table.prototype.applyCollapse = function (api) {
    var self = this, hide = false;
    $(api.table().body()).children('tr').each(function () {
      var $r = $(this);
      if ($r.hasClass('tl-dt-group')) {
        hide = !!self.collapsed['g:' + $r.attr('data-group')];
        $r.toggleClass('tl-dt-collapsed', hide).attr('aria-expanded', hide ? 'false' : 'true')
          .find('.tl-dt-toggle').text(hide ? '+' : '\u2212');
      } else {
        $r.toggleClass('d-none', hide);
      }
    });
  };

  Table.prototype.buildRowGroup = function () {
    var self = this, gi = this.groupIdx, title = this.cols[gi].title;
    return {
      // plain text of the group (not the escaped HTML): grouping compares this string
      dataSrc: function (row) { return str(face(row[gi], 'display')); },
      startRender: function (rows, group) {
        var api = new $.fn.dataTable.Api(rows.context);
        var n = rows.count();
        var text = title + ': ' + group;
        if (self.cfg.showGroupItemsCount) { text += ' (' + n + ' ' + (n > 1 ? labels.items : labels.item) + ')'; }
        var $tr = $('<tr class="tl-dt-group" tabindex="0" role="button"></tr>').attr('data-group', group);
        $('<td></td>').attr('colspan', api.columns(':visible').count())
          .append($('<span class="tl-dt-toggle" aria-hidden="true">\u2212</span>'))
          .append($('<span class="tl-dt-group-text"></span>').text(text))
          .appendTo($tr);
        return $tr;
      }
    };
  };

  Table.prototype.bindGroupClicks = function () {
    var self = this;
    this.$table.on('click keydown', 'tr.tl-dt-group', function (e) {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') { return; }
      e.preventDefault();
      var key = 'g:' + $(this).attr('data-group');
      if (self.collapsed[key]) { delete self.collapsed[key]; } else { self.collapsed[key] = true; }
      self.applyCollapse(self.dt);
    });
  };

  Table.prototype.expandAll = function () { this.collapsed = {}; this.applyCollapse(this.dt); };

  Table.prototype.collapseAll = function () {
    var self = this;
    this.groupNames().forEach(function (g) { self.collapsed['g:' + g] = true; });
    this.applyCollapse(this.dt);
  };

  // the Ext button was one toggle: if everything is collapsed expand, otherwise collapse
  Table.prototype.toggleAllGroups = function () {
    var names = this.groupNames(), self = this;
    var allCollapsed = names.length > 0 && names.every(function (g) { return self.collapsed['g:' + g]; });
    if (allCollapsed) { this.expandAll(); } else { this.collapseAll(); }
  };

  /* ------------------------------------------------------------ toolbar actions */

  Table.prototype.showAllColumns = function () {
    for (var i = 0; i < this.cols.length; i++) {
      if (i === this.groupIdx && this.cfg.hideGroupedColumn) { continue; }  // stays hidden: it is the group header
      this.dt.column(i).visible(true, false);
    }
    this.dt.columns.adjust().draw(false);
  };

  Table.prototype.resetFilters = function () {
    if (this.$filterRow) { this.$filterRow.find('.tl-dt-filter').val(''); }
    this.numFilters = {};
    this.dt.search('');
    this.dt.columns().search('');
    this.applyNumericFilters();   // drops any registered ext.search callback and draws
  };

  Table.prototype.refresh = function () { this.dt.rows().invalidate('data').draw(false); };

  Table.prototype.resetState = function () {
    var self = this;
    this.dt.state.clear();
    this.collapsed = {};
    for (var i = 0; i < this.cols.length; i++) { this.dt.column(i).visible(this.defaultVisible[i], false); }
    if (this.$filterRow) { this.$filterRow.find('.tl-dt-filter').val(''); }
    this.numFilters = {};
    if (this.numFilterFn) { var e2 = $.fn.dataTable.ext.search, ix2 = e2.indexOf(this.numFilterFn); if (ix2 >= 0) { e2.splice(ix2, 1); } this.numFilterFn = null; }
    this.dt.search('');
    this.dt.columns().search('');
    this.dt.order(this.sortIdx >= 0 ? [[this.sortIdx, this.cfg.sortDirection]] : []);
    this.dt.columns.adjust().draw();
  };

  Table.prototype.buildToolbar = function () {
    var self = this, tb = this.cfg.toolbar;
    if (!tb.show) { return; }
    var $bar = $('<div class="tl-dt-toolbar"></div>');

    function button(icon, text, tip, fn) {
      return $('<button type="button" class="btn btn-sm btn-outline-secondary"></button>')
        .attr('title', tip || text)
        .append($('<i aria-hidden="true"></i>').addClass(icon)).append(document.createTextNode(' ' + text))
        .on('click', function () { fn.call(self); })
        .appendTo($bar);
    }

    if (tb.expandCollapseGroups && this.groupIdx >= 0) { button('fa-solid fa-angles-up-down', labels.expandCollapseGroups, null, this.toggleAllGroups); }
    if (tb.showAllColumns) { button('fa-solid fa-table-columns', labels.showAllColumns, labels.showAllColumnsTip, this.showAllColumns); }
    if (tb.defaultState) { button('fa-solid fa-rotate-left', labels.defaultState, null, this.resetState); }
    if (tb.refresh) { button('fa-solid fa-arrows-rotate', labels.refresh, null, this.refresh); }
    if (tb.resetFilters) { button('fa-solid fa-filter-circle-xmark', labels.resetFilters, null, this.resetFilters); }

    // column chooser + export come from the Buttons extension (loaded by DataTables.inc.tpl)
    if ($.fn.dataTable.Buttons) {
      var domCfg = { container: { className: 'btn-group' }, button: { className: 'btn btn-sm btn-outline-secondary' } };
      var hideable = [];
      this.cols.forEach(function (c, i) {
        if (c.hideable !== false && !(i === self.groupIdx && self.cfg.hideGroupedColumn)) { hideable.push(i); }
      });
      if (tb.showAllColumns && hideable.length && $.fn.dataTable.ext.buttons.colvis) {
        $bar.append(new $.fn.dataTable.Buttons(this.dt, { dom: domCfg, buttons: [{ extend: 'colvis', text: labels.colvis, columns: hideable }] }).container());
      }
      if (tb.export && $.fn.dataTable.ext.buttons.csvHtml5) {
        $bar.append(new $.fn.dataTable.Buttons(this.dt, { dom: domCfg, buttons: [
          { extend: 'csvHtml5', text: labels.exportCsv, filename: this.id, exportOptions: { columns: ':visible' } },
          { extend: 'excelHtml5', text: labels.exportExcel, filename: this.id, title: null, exportOptions: { columns: ':visible' } }
        ] }).container());
      }
    }

    if (this.cfg.multiSort) {
      $('<span class="tl-dt-hint"></span>').attr('title', labels.multisortTip)
        .append($('<i class="fa-solid fa-circle-info" aria-hidden="true"></i>')).append(document.createTextNode(' ' + labels.multisort))
        .appendTo($bar);
    }
    $(this.dt.table().container()).prepend($bar);
  };

  /* ------------------------------------------------------------------- init */

  Table.prototype.init = function () {
    var self = this, cfg = this.cfg;

    this.$table = $('#' + this.id);
    if (!this.$table.length) { return fail(this.id, 'no <table id="' + this.id + '"> in the page'); }
    if (!$.fn.DataTable) { return fail(this.id, 'DataTables is not loaded'); }
    if (cfg.groupBy && !$.fn.dataTable.RowGroup) { return fail(this.id, 'the DataTables RowGroup extension is not loaded'); }

    this.groupIdx = cfg.groupBy ? this.colIndexById(cfg.groupBy) : -1;
    this.sortIdx = cfg.sortBy ? this.colIndexById(cfg.sortBy) : -1;
    this.defaultVisible = this.cols.map(function (c, i) {
      return c.visible !== false && !(i === self.groupIdx && cfg.hideGroupedColumn);
    });
    // a saved layout is only valid for the same columns/grouping: otherwise it is ignored
    this.sig = [this.id, this.cols.map(function (c, i) { return c.id + (self.defaultVisible[i] ? '+' : '-'); }).join(','), cfg.groupBy, cfg.hideGroupedColumn].join('|');

    this.buildHead();

    var opts = {
      data: this.data,
      columns: this.buildColumnDefs(),
      autoWidth: false,
      deferRender: true,
      orderCellsTop: true,
      order: this.sortIdx >= 0 ? [[this.sortIdx, cfg.sortDirection]] : [],
      orderMulti: !!cfg.multiSort,
      paging: !!cfg.paging,
      pageLength: cfg.pageLength || 50,
      lengthChange: false,
      info: !!cfg.paging,
      searching: true,   // needed for the column boxes; the global box is only drawn if dom has 'f'
      dom: (cfg.globalSearch ? "<'tl-dt-search'f>" : '') + 't' + (cfg.paging ? "<'tl-dt-pager'ip>" : ''),
      stateSave: !!cfg.stateSave,
      stateDuration: 0,   // 0 = localStorage with no expiry (the Ext cookie did not expire either)
      stateSaveParams: function (s, data) {
        data.tlSig = self.sig;
        // The PHP-declared default sort (opts.order) is applied by DataTables when the
        // loaded state has no 'order'. So only persist a sort the USER changed: if the
        // sort equals the default, drop it (null -> not stored) and the default survives
        // reloads instead of a stale custom sort being restored over it.
        var def = opts.order || [];
        if (data.order) {
          var same = data.order.length === def.length;
          for (var i = 0; i < data.order.length; i++) {
            var o = data.order[i];
            if (o[0] !== def[i][0] || (o[1] || 'asc') !== (def[i][1] || 'asc')) { same = false; break; }
          }
          if (same) { data.order = null; }
        }
      },
      stateLoadParams: function (s, data) { if (data.tlSig !== self.sig) { return false; } },
      language: { emptyTable: labels.empty, zeroRecords: labels.noMatch, search: labels.search + ':' },
      // Per-row CSS class (the old Ext "getRowClass"). The PHP appends a trailing
      // {__row: 'className'} marker cell to rows that need one (tlDataTable::$rowClass);
      // it sits past the last declared column, so DataTables never renders it - we only
      // read it here to add the class to the <tr> (e.g. usersView colors a row by role).
      createdRow: function (row, data) {
        var rc = data[self.cols.length];
        if (rc && rc.__row) { $(row).addClass(rc.__row); }
      },
      drawCallback: function () { self.applyCollapse(this.api()); },
      initComplete: function () { self.syncFilterInputs(this.api()); }
    };
    if (this.groupIdx >= 0) {
      // groups must stay together: the group column is ALWAYS the first sort key, the user's sort comes after
      opts.orderFixed = { pre: [[this.groupIdx, 'asc']] };
      opts.rowGroup = this.buildRowGroup();
    }
    if (cfg.columnReorder && $.fn.dataTable.ColReorder) { opts.colReorder = true; }

    try {
      this.dt = this.$table.DataTable(opts);
    } catch (e) {
      return fail(this.id, 'DataTables error: ' + e.message);
    }
    if (this.sortIdx >= 0) {
      var cur = this.dt.order();
      if (!cur || !cur.length) { this.dt.order([[this.sortIdx, cfg.sortDirection]]).draw(false); }
    }
    // A persisted sort of [] (an old state or a cleared sort) drops the DataTables 'order'
    // entirely; the block above forces the PHP-declared default back on so a reload never
    // shows an unsorted table. User sorts that differ from the default are restored normally.

    this.bindFilters();
    this.bindGroupClicks();
    this.buildToolbar();
    // group header rows span the visible columns: redraw when columns are shown/hidden
    this.dt.on('column-visibility.dt', function () { self.dt.draw(false); });

    this.$table.on('click', '.tl-dt-detail', function (e) {
      e.preventDefault();
      fire(this, 'tl-dt-detail', { tableID: self.id, id: $(this).attr('data-detail-id') });
    });

    // In-cell action icons (rowActions / checkAction) fire 'tl-dt-action'. The page owns the
    // handler; it receives {tableID, action, args, row}. 'args' and 'row' were stored as
    // JSON strings in the markup and decoded here. Replaces the javascript: URLs of the Ext links.
    this.$table.on('click change', '.tl-dt-action, .tl-dt-check', function (e) {
      if (e.type === 'click') { e.preventDefault(); }
      var args = {};
      try { args = JSON.parse($(this).attr('data-args') || '{}'); } catch (err) { args = {}; }
      fire(this, 'tl-dt-action', {
        tableID: self.id,
        action: $(this).attr('data-action'),
        args: args,
        row: $(this).attr('data-row') || null
      });
    });

    this.$table.data('tlDataTable', this);
    instances[this.id] = this;
    fire(this.$table[0], 'tl-dt-ready', { tableID: this.id });
  };

  Table.prototype.destroy = function () {
    if (this.numFilterFn) { var ext = $.fn.dataTable.ext.search, ix = ext.indexOf(this.numFilterFn); if (ix >= 0) { ext.splice(ix, 1); } this.numFilterFn = null; }
    if (this.dt) { this.dt.destroy(); }
    delete instances[this.id];
  };

  /* -------------------------------------------------------------- bootstrap */

  function register(item) {
    if (!item || !item.tableID) { return; }
    if (!$) { return fail(item.tableID, 'jQuery is not loaded'); }
    $(function () {
      if (instances[item.tableID]) { instances[item.tableID].destroy(); }
      new Table(item).init();
    });
  }

  win.TLDataTable = {
    __loaded: true,
    setLabels: function (l) { $.extend(labels, l || {}); },
    get: function (id) { return instances[id]; },
    esc: esc,
    renderers: renderers,
    sortTypes: sortTypes,
    register: register
  };

  // take over the queue: tables queued before this file loaded, and every later push()
  var pending = win.TLDataTableQueue;
  win.TLDataTableQueue = { push: function (item) { register(item); return 1; } };
  if (pending && pending.length) {
    for (var q = 0; q < pending.length; q++) { register(pending[q]); }
  }

})(window, document);
