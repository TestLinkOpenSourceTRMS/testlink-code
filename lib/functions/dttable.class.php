<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later.
 *
 * @filesource  dttable.class.php
 * @package     TestLink
 * @since       2.0 (adminlte4 template)
 *
 * Helper class used for jQuery DataTables tables (adminlte4 template).
 * It is the DataTables twin of tlExtTable (exttable.class.php): same constructor,
 * same public option names, same render*() entry points, so a page changes
 * "new tlExtTable(...)" into "new tlDataTable(...)" and keeps the rest.
 *
 * WHAT IT DOES (and what it does NOT do)
 *  - It does NOT draw anything. It only prepares data + configuration and prints
 *    them as JSON inside a <script> tag. The browser side (gui/javascript/tl_datatable.js,
 *    class TLDataTable) reads that JSON and builds the table.
 *  - Because the page is HTML, everything printed here is made safe for a <script>
 *    block (see jsonEncode()): "<" and ">" are written as \u003C / \u003E, so a text
 *    like  </script>  or  <!--  inside an event description can not break the page.
 *
 * CELL VALUES ("orthogonal data")
 *  A DataTables cell can have several faces: what the user SEES (display), what the
 *  table SORTS by (sort) and what the search box/column filter MATCHES (filter).
 *  A cell is therefore either:
 *    - a plain value:          'admin'
 *    - or built with cell():   tlDataTable::cell('21/12/2026 13:48:13', 1766321293)
 *  This replaces the HTML-comment trick used with Ext (<!--1766321293-->21/12/2026 ...).
 *  Cell text must be PLAIN TEXT (no HTML, no htmlentities): the browser escapes it.
 *
 * @see exttable.class.php   the Ext JS twin
 * @see docs/PLAN_adminlte4_datatables_eventviewer.md
 */
require_once('table.class.php');

class tlDataTable extends tlTable
{
  /**
   * Flags for json_encode(). "TAG" is the important one: it escapes < and >.
   * "INVALID_UTF8_SUBSTITUTE" replaces broken bytes by U+FFFD instead of failing
   * (an old event with a bad byte must not make the whole table disappear).
   */
  const JSON_FLAGS = JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG |
                     JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;

  /** keys a cell array may contain (anything else is dropped) */
  const CELL_KEYS = 'display,sort,filter,detail,cssClass';

  /**
   * Custom behaviour indexed by column type: array('render' => 'jsRendererName',
   * 'sort' => 'jsSortTypeName'). The names must exist in TLDataTable.renderers /
   * TLDataTable.sortTypes (gui/javascript/tl_datatable.js). Same idea as tlExtTable.
   * @see addCustomBehaviour()
   */
  protected $customBehaviour = array();

  /* ------------------------------------------------------------------ *
   * Options. Same names and defaults as tlExtTable, unless noted.
   * ------------------------------------------------------------------ */

  /** Shift+click on headers sorts by several columns (replaces Ext "MultiSort" toolbar). */
  public $allowMultiSort = true;

  /**
   * -1 = no grouping. Otherwise the col_id of the column to group by.
   * Use setGroupByColumnName() to set it from a (localized) column title.
   */
  public $groupByColumn = -1;

  /** If true the column the table is grouped by is not shown as a column. */
  public $hideGroupedColumn = true;

  /** If true the group header shows "(N Items)". */
  public $showGroupItemsCount = true;

  /** col_id of the default sort column (null = keep the order of the rows). */
  public $sortByColumn = null;

  /** 'ASC' or 'DESC', used with $sortByColumn. */
  public $sortDirection = 'DESC';

  public $title = null;

  /* toolbar */
  public $showToolbar = true;
  public $toolbarExpandCollapseGroupsButton = true;
  public $toolbarShowAllColumnsButton = true;
  public $toolbarDefaultStateButton = true;
  public $toolbarRefreshButton = true;
  public $toolbarResetFiltersButton = true;

  /** Export (CSV/Excel) button. Default comes from config: enableTableExportButton. */
  public $showExportButton = false;

  /** Remember layout (sort, hidden columns, filters) in the browser (localStorage). */
  public $storeTableState = true;

  /* ----- new options (do not exist in tlExtTable) ----- */

  /** One input per column in a second header row (the Ext "string" filter). */
  public $columnFilters = true;

  /** Paging is OFF by default: Ext showed all rows (the page already limits them). */
  public $paging = false;
  public $pageLength = 50;

  /** Global search box. OFF by default (the Ext table had none). */
  public $showGlobalSearch = false;

  /** Let the user drag columns to reorder them (Ext had no such toolbar feature). */
  public $allowColumnReorder = false;


  /**
   * @param array  $columns  same format as tlTable::__construct() (title / title_key, col_id,
   *                         width, hidden, type, filter, filterOptions, sortable, ...)
   * @param array  $data     rows; each row = array of cell values (see cell())
   * @param string $tableID  unique id of the table: it is the HTML id AND the key used
   *                         to store the layout in the browser
   *
   * @see tlTable::__construct($columns, $data, $tableID)
   */
  public function __construct($columns, $data, $tableID)
  {
    parent::__construct($columns, $data, $tableID);
    $this->showExportButton = config_get('enableTableExportButton');
  }

  /**
   * Adds behaviour for a column type (custom rendering and/or sort value).
   * Same signature as tlExtTable::addCustomBehaviour().
   *
   * Example: $table->addCustomBehaviour('detailText', array('render' => 'detailLink'));
   * then use 'type' => 'detailText' in the column definition.
   * The JS function must exist in TLDataTable.renderers.
   */
  public function addCustomBehaviour($type, $behaviour)
  {
    foreach (array('render','sort') as $k)
    {
      if (isset($behaviour[$k]) && !self::isJsName($behaviour[$k]))
      {
        throw new Exception("tlDataTable: invalid '{$k}' name for type '{$type}': " . $behaviour[$k]);
      }
    }
    $this->customBehaviour[$type] = $behaviour;
  }

  /**
   * Builds a cell with several faces (orthogonal data).
   *
   * @param string          $display text shown to the user (PLAIN TEXT, no HTML)
   * @param string|int|null $sort    value used for sorting (null = same as display)
   * @param string|null     $filter  value used by search/filter (null = same as display)
   * @param mixed|null      $detail  extra id carried by the cell (e.g. event id for a details button)
   * @param string|null     $cssClass optional CSS class for the cell content
   * @return array
   */
  public static function cell($display, $sort = null, $filter = null, $detail = null, $cssClass = null)
  {
    $c = array('display' => $display);
    if (!is_null($sort))     { $c['sort'] = $sort; }
    if (!is_null($filter))   { $c['filter'] = $filter; }
    if (!is_null($detail))   { $c['detail'] = $detail; }
    if (!is_null($cssClass)) { $c['cssClass'] = $cssClass; }
    return $c;
  }

  /**
   * JSON of the rows: [[cell, cell, ...], [cell, cell, ...]].
   * Rows are re-indexed (named keys would make JSON objects instead of arrays),
   * short rows are padded with '', a row longer than the column list is a programming error.
   * $this->data is NOT modified.
   */
  public function buildContent()
  {
    $n = count($this->columns);
    $rows = array();
    if (!is_null($this->data))
    {
      foreach ($this->data as $row)
      {
        $row = array_values((array)$row);
        if (count($row) > $n)
        {
          throw new Exception("tlDataTable '{$this->tableID}': a row has " . count($row) .
                              " cells but there are only {$n} columns");
        }
        $out = array();
        foreach ($row as $cell)
        {
          $out[] = self::normalizeCell($cell);
        }
        while (count($out) < $n)
        {
          $out[] = '';
        }
        $rows[] = $out;
      }
    }
    return self::jsonEncode($rows);
  }

  /**
   * JSON of the column definitions (one object per column, in column order).
   * Unlike tlExtTable, columns marked 'hidden' are NOT dropped: they are sent with
   * "visible": false, so "Show all columns" can reveal them.
   *
   *   idx         position of the cell inside each row
   *   id          col_id (stable identifier, e.g. id_th_timestamp)
   *   title       header text
   *   width       relative width (same meaning as the Ext "width" with forceFit), or null
   *   visible     false for hidden columns
   *   type        column type (see addCustomBehaviour()), or null
   *   render      name of the JS renderer, or null
   *   sortType    name of the JS sort-value function, or null
   *   orderable   false if 'sortable' => false
   *   filter      array('type'=>'string'|'list'|'none', 'options'=>array(...))
   *   hideable    false if 'hideable' => false (column chooser does not list it)
   */
  public function buildColumns()
  {
    $cols = array();
    foreach ($this->columns as $idx => $column)
    {
      if (isset($column['tlType']))
      {
        // Ext special columns (e.g. 'disableUser' action column) are not ported yet.
        // Fail loudly: a silently missing column is much harder to find.
        throw new Exception("tlDataTable: tlType '{$column['tlType']}' is not supported yet");
      }

      $def = array('idx' => $idx,
                   'id' => $column['col_id'],
                   'title' => isset($column['title']) ? $column['title'] : '',
                   'width' => isset($column['width']) ? $column['width'] : null,
                   'visible' => !(isset($column['hidden']) && self::isTrue($column['hidden'])),
                   'type' => isset($column['type']) ? $column['type'] : null,
                   'render' => null,
                   'sortType' => null,
                   'orderable' => !(isset($column['sortable']) && !self::isTrue($column['sortable'])),
                   'hideable' => !(isset($column['hideable']) && !self::isTrue($column['hideable'])));

      if (!is_null($def['type']) && isset($this->customBehaviour[$def['type']]))
      {
        $b = $this->customBehaviour[$def['type']];
        $def['render'] = isset($b['render']) ? $b['render'] : null;
        $def['sortType'] = isset($b['sort']) ? $b['sort'] : null;
      }

      // filter: no value = string filter (same default as Ext); 'none' / false = no filter
      $f = array('type' => 'string', 'options' => null);
      if (isset($column['filter']))
      {
        $f['type'] = ($column['filter'] === false) ? 'none' : strtolower((string)$column['filter']);
        if (isset($column['filterOptions']))
        {
          $f['options'] = array_values((array)$column['filterOptions']);
        }
      }
      $def['filter'] = $f;

      $cols[] = $def;
    }
    return self::jsonEncode($cols);
  }

  /**
   * JSON of the table options (what tlExtTable spreads over getGridSettings()
   * and getGridViewConfig()).
   */
  public function buildConfig()
  {
    $cfg = array('tableID' => $this->tableID,
                 'title' => $this->title,
                 'groupBy' => ($this->groupByColumn === -1 || is_null($this->groupByColumn)) ? null : $this->groupByColumn,
                 'hideGroupedColumn' => (bool)$this->hideGroupedColumn,
                 'showGroupItemsCount' => (bool)$this->showGroupItemsCount,
                 'sortBy' => $this->sortByColumn,
                 'sortDirection' => (strtoupper($this->sortDirection) == 'ASC') ? 'asc' : 'desc',
                 'multiSort' => (bool)$this->allowMultiSort,
                 'columnFilters' => (bool)$this->columnFilters,
                 'columnReorder' => (bool)$this->allowColumnReorder,
                 'paging' => (bool)$this->paging,
                 'pageLength' => (int)$this->pageLength,
                 'globalSearch' => (bool)$this->showGlobalSearch,
                 'stateSave' => (bool)$this->storeTableState,
                 'toolbar' => array('show' => (bool)$this->showToolbar,
                                    'expandCollapseGroups' => (bool)$this->toolbarExpandCollapseGroupsButton,
                                    'showAllColumns' => (bool)$this->toolbarShowAllColumnsButton,
                                    // "reset to default state" makes no sense if the state is not stored
                                    'defaultState' => (bool)($this->toolbarDefaultStateButton && $this->storeTableState),
                                    'refresh' => (bool)$this->toolbarRefreshButton,
                                    'resetFilters' => (bool)$this->toolbarResetFiltersButton,
                                    'export' => (bool)$this->showExportButton));
    return self::jsonEncode($cfg);
  }

  /**
   * Outputs the <script> that hands this table to the browser.
   * It pushes the table into a queue (window.TLDataTableQueue); tl_datatable.js empties
   * the queue when it starts. This way the order "script loaded first" or
   * "data printed first" does not matter.
   */
  public function renderHeadSection()
  {
    $s  = '<script type="text/javascript">' . "\n";
    $s .= '(window.TLDataTableQueue = window.TLDataTableQueue || []).push({' . "\n";
    $s .= ' tableID: ' . self::jsonEncode($this->tableID) . ",\n";
    $s .= ' columns: ' . $this->buildColumns() . ",\n";
    $s .= ' data: ' . $this->buildContent() . ",\n";
    $s .= ' config: ' . $this->buildConfig() . "\n";
    $s .= "});\n";
    $s .= '</script>' . "\n\n";
    return $s;
  }

  /**
   * Outputs the code that all tables share. Only creates the queue; the real
   * code lives in gui/javascript/tl_datatable.js (included by inc_dt_table.tpl).
   */
  public function renderCommonGlobals()
  {
    return '<script type="text/javascript">' . "\n" .
           'window.TLDataTableQueue = window.TLDataTableQueue || [];' . "\n" .
           '</script>' . "\n\n";
  }

  /**
   * Outputs the (empty) <table> that DataTables will fill.
   * The id is the tableID (the Ext version used tableID + "_target").
   */
  public function renderBodySection()
  {
    return '<table id="' . htmlspecialchars($this->tableID, ENT_QUOTES, 'UTF-8') . '"' .
           ' class="table table-sm table-striped table-hover w-100 tl-dt"></table>';
  }

  /**
   * Convenience: group by the column with this (localized) title.
   * Unlike tlExtTable (which silently used the first column) an unknown title throws.
   */
  public function setGroupByColumnName($name)
  {
    $this->groupByColumn = $this->columns[$this->getColumnIdxByName($name)]['col_id'];
  }

  /** Convenience: sort by the column with this (localized) title. */
  public function setSortByColumnName($name)
  {
    $this->sortByColumn = $this->columns[$this->getColumnIdxByName($name)]['col_id'];
  }

  /* ------------------------------------------------------------------ *
   * internals
   * ------------------------------------------------------------------ */

  protected function getColumnIdxByName($name)
  {
    foreach ($this->columns as $key => $column)
    {
      if (isset($column['title']) && $name == $column['title'])
      {
        return $key;
      }
    }
    throw new Exception("tlDataTable '{$this->tableID}': there is no column titled '{$name}'");
  }

  /** plain value stays plain; array keeps only the allowed keys; null becomes '' */
  protected static function normalizeCell($v)
  {
    if (is_array($v))
    {
      $allowed = explode(',', self::CELL_KEYS);
      $c = array('display' => '');   // always first, always present
      foreach ($allowed as $k)
      {
        if (array_key_exists($k, $v) && !is_null($v[$k]))
        {
          $c[$k] = is_scalar($v[$k]) ? $v[$k] : (string)json_encode($v[$k]);
        }
      }
      return $c;
    }
    if (is_null($v))
    {
      return '';
    }
    return is_scalar($v) ? $v : (string)$v;
  }

  /** json_encode that is safe inside <script> and never fails silently */
  protected static function jsonEncode($value)
  {
    $json = json_encode($value, self::JSON_FLAGS);
    if ($json === false)
    {
      throw new Exception('tlDataTable: json_encode failed: ' . json_last_error_msg());
    }
    return $json;
  }

  /** true for true, 1, '1', 'true' (Ext columns use the strings 'true' / 'false') */
  protected static function isTrue($v)
  {
    return $v === true || $v === 1 || $v === '1' || strtolower((string)$v) === 'true';
  }

  protected static function isJsName($name)
  {
    return is_string($name) && preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $name) === 1;
  }
}
