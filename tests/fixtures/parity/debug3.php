<?php
require_once 'vendor/autoload.php';

use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;

$spreadsheet = new Spreadsheet();
$sheet = $spreadsheet->getActiveSheet();
$sheet->setCellValue('A2', 'Test Case');

// Apply styles with CORRECT PhpSpreadsheet keys
$sheet->getStyle('A2')->applyFromArray([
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

$writer = new Xlsx($spreadsheet);
$writer->save('/tmp/debug3.xlsx');

$loaded = IOFactory::load('/tmp/debug3.xlsx');
$ls = $loaded->getActiveSheet();

echo "=== Border on A2 after save/load ===
";
$borders = $ls->getStyle('A2')->getBorders();
echo "getTop(): '" . $borders->getTop()->getBorderStyle() . "'
";
echo "getBottom(): '" . $borders->getBottom()->getBorderStyle() . "'
";
echo "getLeft(): '" . $borders->getLeft()->getBorderStyle() . "'
";
echo "getRight(): '" . $borders->getRight()->getBorderStyle() . "'
";

echo "
=== Fill on A2 after save/load ===
";
$fill = $ls->getStyle('A2')->getFill();
echo "getFillType(): '" . $fill->getFillType() . "'
";
echo "getStartColor getARGB: '" . $fill->getStartColor()->getARGB() . "'
";

echo "
=== Font bold on A2 ===
";
echo "getBold: " . ($ls->getStyle('A2')->getFont()->getBold() ? 'true' : 'false') . "
";
