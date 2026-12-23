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
$sheet->setCellValue('B2', 456);

$sheet->getStyle('A2:B3')->applyFromArray([
    'font' => ['bold' => true],
    'borders' => [
        'outline' => ['style' => Border::BORDER_MEDIUM],
        'vertical' => ['style' => Border::BORDER_THIN],
    ],
    'fill' => ['type' => Fill::FILL_SOLID, 'startcolor' => ['argb' => 'FF9999FF']],
]);

$writer = new Xlsx($spreadsheet);
$writer->save('/tmp/debug_style.xlsx');

$loaded = IOFactory::load('/tmp/debug_style.xlsx');
$ls = $loaded->getActiveSheet();

echo "=== Borders on A2 ===
";
$borders = $ls->getStyle('A2')->getBorders();
echo "getTop: " . ($borders->getTop()->getBorderStyle() ?? 'NULL') . "
";
echo "getBottom: " . ($borders->getBottom()->getBorderStyle() ?? 'NULL') . "
";
echo "getLeft: " . ($borders->getLeft()->getBorderStyle() ?? 'NULL') . "
";
echo "getRight: " . ($borders->getRight()->getBorderStyle() ?? 'NULL') . "
";
echo "getOutline: ";
try { echo $borders->getOutline()->getBorderStyle() . "
"; } catch (\Exception $e) { echo "EXCEPTION: " . $e->getMessage() . "
"; }
echo "getVertical: ";
try { echo $borders->getVertical()->getBorderStyle() . "
"; } catch (\Exception $e) { echo "EXCEPTION: " . $e->getMessage() . "
"; }
echo "getHorizontal: ";
try { echo $borders->getHorizontal()->getBorderStyle() . "
"; } catch (\Exception $e) { echo "EXCEPTION: " . $e->getMessage() . "
"; }

echo "
=== Fill on A2 ===
";
$fill = $ls->getStyle('A2')->getFill();
echo "getFillType: '" . $fill->getFillType() . "'
";
echo "getStartColor getARGB: '" . ($fill->getStartColor() ? $fill->getStartColor()->getARGB() : 'NULL') . "'
";
echo "getEndColor getARGB: '" . ($fill->getEndColor() ? $fill->getEndColor()->getARGB() : 'NULL') . "'
";

echo "
=== All fill methods ===
";
$ref = new ReflectionClass($fill);
foreach ($ref->getMethods() as $method) {
    if (strpos($method->getName(), 'get') === 0 || strpos($method->getName(), 'has') === 0) {
        try {
            $result = $method->invoke($fill);
            echo $method->getName() . ": " . (is_array($result) ? json_encode($result) : $result) . "
";
        } catch (\Exception $e) {
            echo $method->getName() . ": EXCEPTION " . $e->getMessage() . "
";
        }
    }
}
