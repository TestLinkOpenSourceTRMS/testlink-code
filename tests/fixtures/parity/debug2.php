<?php
require_once 'vendor/autoload.php';

use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;

echo "Border::BORDER_THIN = '" . Border::BORDER_THIN . "'
";
echo "Fill::FILL_SOLID = '" . Fill::FILL_SOLID . "'

";

$spreadsheet = new Spreadsheet();
$sheet = $spreadsheet->getActiveSheet();
$sheet->setCellValue('A2', 'Test Case');

$sheet->getStyle('A2')->applyFromArray([
    'font' => ['bold' => true],
    'borders' => [
        'allBorders' => ['style' => Border::BORDER_THIN],
    ],
    'fill' => ['type' => Fill::FILL_SOLID, 'startcolor' => ['argb' => 'FF9999FF']],
]);

$writer = new Xlsx($spreadsheet);
$writer->save('/tmp/debug2.xlsx');

$loaded = IOFactory::load('/tmp/debug2.xlsx');
$ls = $loaded->getActiveSheet();

echo "
=== Border on A2 after save/load ===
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
echo "getAllBorders(): 
";
var_dump($borders->getAllBorders());

echo "
=== Fill on A2 after save/load ===
";
$fill = $ls->getStyle('A2')->getFill();
echo "getFillType(): '" . $fill->getFillType() . "'
";
echo "getStartColor getARGB: '" . $fill->getStartColor()->getARGB() . "'
";
echo "hasFill: " . ($fill->getFillType() !== 'none' ? 'yes' : 'no') . "
";

echo "
=== Font on A2 after save/load ===
";
echo "getBold: " . ($ls->getStyle('A2')->getFont()->getBold() ? 'true' : 'false') . "
";
