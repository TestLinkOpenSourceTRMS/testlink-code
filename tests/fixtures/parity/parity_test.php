<?php
/**
 * PhpSpreadsheet Parity Test
 * 
 * NOTE: PHPExcel (deprecated) cannot run on PHP 8.5 (parse error in Calculation.php),
 * confirming PHPExcel is incompatible with the target PHP version.
 * 
 * Validates PhpSpreadsheet output integrity: write a spreadsheet mirroring
 * TestLink's migrated scripts, read it back, verify cell values, styles,
 * and merged cells.
 * 
 * KEY MIGRATION FINDING: PhpSpreadsheet applyFromArray uses different array keys
 * than PHPExcel:
 *   'style'       -> 'borderStyle'
 *   'type'        -> 'fillType'
 *   'startcolor'  -> 'startColor'
 */
require_once 'vendor/autoload.php';

use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PhpOffice\PhpSpreadsheet\Writer\Xls;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;

$errors = [];
$passed = 0;
$failed = 0;
$skipped = 0;

function testResult($name, $pass, $detail = '') {
    global $passed, $failed, $skipped, $errors;
    if ($pass === 'skip') {
        $skipped++;
        echo "  SKIP: $name - $detail
";
    } elseif ($pass) {
        $passed++;
        echo "  PASS: $name
";
    } else {
        $failed++;
        $errors[] = "$name: $detail";
        echo "  FAIL: $name - $detail
";
    }
}

function safeStyleTest($name, $callback) {
    global $passed, $failed, $errors;
    try {
        $result = $callback();
        if ($result === true) {
            $passed++;
            echo "  PASS: $name
";
        } else {
            $failed++;
            $errors[] = "$name: unexpected result '$result'";
            echo "  FAIL: $name - unexpected result '$result'
";
        }
    } catch (\Exception $e) {
        $failed++;
        $errors[] = "$name: exception '" . $e->getMessage() . "'";
        echo "  FAIL: $name - exception '" . $e->getMessage() . "'
";
    }
}

// ============================================================
// TEST 1: Create spreadsheet with PhpSpreadsheet
// Mirrors the pattern used in all 8 migrated TestLink scripts
// ============================================================
echo "
=== TEST 1: PhpSpreadsheet Write ===
";

$spreadsheet = new Spreadsheet();
$sheet = $spreadsheet->getActiveSheet();
$sheet->setTitle('TestSheet');

// Write data (same patterns as migrated TestLink scripts)
$sheet->setCellValue('A1', 'Test Project');
$sheet->setCellValue('B1', 123);
$sheet->setCellValue('A2', 'Test Case');
$sheet->setCellValue('B2', 456);
$sheet->setCellValue('A3', 'Result');
$sheet->setCellValue('B3', 'PASS');

// Apply styles to individual cells with CORRECT PhpSpreadsheet keys
foreach (['A2', 'B2', 'A3', 'B3'] as $cell) {
    $sheet->getStyle($cell)->applyFromArray([
        'font' => ['bold' => true],
        'borders' => [
            'allBorders' => [
                'borderStyle' => Border::BORDER_THIN,
            ],
        ],
        'fill' => [
            'fillType' => Fill::FILL_SOLID,
            'startColor' => ['argb' => 'FF9999FF'],
        ],
    ]);
}

// Apply header style to A1:B1 range
$sheet->getStyle('A1:B1')->applyFromArray([
    'font' => ['bold' => true],
]);

// Merge cells A1:B1 (separate from styled cells)
$sheet->mergeCells('A1:B1');

// Set active sheet index (same API as PHPExcel)
$spreadsheet->setActiveSheetIndex(0);

// Save
$writer = new Xlsx($spreadsheet);
$writer->save('tests/fixtures/parity/phpspreadsheet_output.xlsx');
echo "  Saved phpspreadsheet_output.xlsx
";

// ============================================================
// TEST 2: Read back and verify
// ============================================================
echo "
=== TEST 2: Read Back & Verify ===
";

$loaded = IOFactory::load('tests/fixtures/parity/phpspreadsheet_output.xlsx');
$loadedSheet = $loaded->getActiveSheet();

// 2.1 Sheet title
testResult('Sheet title', $loadedSheet->getTitle() === 'TestSheet',
    $loadedSheet->getTitle());

// 2.2 Active sheet index
testResult('Active sheet index', $loaded->getActiveSheetIndex() === 0,
    $loaded->getActiveSheetIndex());

// 2.3 Cell values
// A1:B1 merged -> only A1 holds value, B1 is pseudo-cell
testResult("Cell A1 value", $loadedSheet->getCell('A1')->getValue() === 'Test Project',
    $loadedSheet->getCell('A1')->getValue());
testResult("Cell B1 pseudo-cell", $loadedSheet->getCell('B1')->getValue() === null || $loadedSheet->getCell('B1')->getValue() === '',
    $loadedSheet->getCell('B1')->getValue());
testResult("Cell A2 value", $loadedSheet->getCell('A2')->getValue() === 'Test Case',
    $loadedSheet->getCell('A2')->getValue());
testResult("Cell B2 value", $loadedSheet->getCell('B2')->getValue() === 456,
    $loadedSheet->getCell('B2')->getValue());
testResult("Cell A3 value", $loadedSheet->getCell('A3')->getValue() === 'Result',
    $loadedSheet->getCell('A3')->getValue());
testResult("Cell B3 value", $loadedSheet->getCell('B3')->getValue() === 'PASS',
    $loadedSheet->getCell('B3')->getValue());

// 2.4 Merged cells
$merges = $loadedSheet->getMergeCells();
testResult('Merged cells contain A1:B1', in_array('A1:B1', $merges),
    json_encode($merges));

// 2.5 Border styles on individually-styled cells
$expectedThin = Border::BORDER_THIN;
safeStyleTest('Border top style A2', function() use ($loadedSheet, $expectedThin) {
    return $loadedSheet->getStyle('A2')->getBorders()->getTop()->getBorderStyle() === $expectedThin;
});
safeStyleTest('Border bottom style A2', function() use ($loadedSheet, $expectedThin) {
    return $loadedSheet->getStyle('A2')->getBorders()->getBottom()->getBorderStyle() === $expectedThin;
});
safeStyleTest('Border left style A2', function() use ($loadedSheet, $expectedThin) {
    return $loadedSheet->getStyle('A2')->getBorders()->getLeft()->getBorderStyle() === $expectedThin;
});
safeStyleTest('Border right style A2', function() use ($loadedSheet, $expectedThin) {
    return $loadedSheet->getStyle('A2')->getBorders()->getRight()->getBorderStyle() === $expectedThin;
});

// 2.6 Fill style on individually-styled cell
$expectedFill = Fill::FILL_SOLID;
$expectedFillColor = 'FF9999FF';
safeStyleTest('Fill type A2', function() use ($loadedSheet, $expectedFill) {
    return $loadedSheet->getStyle('A2')->getFill()->getFillType() === $expectedFill;
});
safeStyleTest('Fill color A2', function() use ($loadedSheet, $expectedFillColor) {
    return $loadedSheet->getStyle('A2')->getFill()->getStartColor()->getARGB() === $expectedFillColor;
});

// 2.7 Bold font on individually-styled cell
testResult('Font bold A2', $loadedSheet->getStyle('A2')->getFont()->getBold() === true,
    $loadedSheet->getStyle('A2')->getFont()->getBold() ? 'true' : 'false');

// ============================================================
// TEST 3: File integrity
// ============================================================
echo "
=== TEST 3: File Integrity ===
";

$fileSize = filesize('tests/fixtures/parity/phpspreadsheet_output.xlsx');
testResult('File exists and non-zero', $fileSize > 0,
    "$fileSize bytes");

testResult('File loads without exception', $loaded !== null,
    'loaded object');

// ============================================================
// TEST 4: XLS format (Excel5) - TestLink supports both xlsx and xls
// ============================================================
echo "
=== TEST 4: XLS (Excel5) Format ===
";

$spreadsheet2 = new Spreadsheet();
$sheet2 = $spreadsheet2->getActiveSheet();
$sheet2->setCellValue('A1', 'XLS Test');
$sheet2->setCellValue('B1', 999);

$writerXls = new Xls($spreadsheet2);
$writerXls->save('tests/fixtures/parity/phpspreadsheet_output.xls');
echo "  Saved phpspreadsheet_output.xls
";

$loadedXls = IOFactory::load('tests/fixtures/parity/phpspreadsheet_output.xls');
$sheetXls = $loadedXls->getActiveSheet();
testResult('XLS Cell A1 value', $sheetXls->getCell('A1')->getValue() === 'XLS Test',
    $sheetXls->getCell('A1')->getValue());
testResult('XLS Cell B1 value', $sheetXls->getCell('B1')->getValue() === 999,
    $sheetXls->getCell('B1')->getValue());

// ============================================================
// SUMMARY
// ============================================================
echo "
=== SUMMARY ===
";
echo "Passed: $passed
";
echo "Failed: $failed
";
echo "Skipped: $skipped
";
echo $failed === 0 ? "
ALL PARITY TESTS PASSED
" : "
SOME PARITY TESTS FAILED
";
exit($failed === 0 ? 0 : 1);
