<?php

namespace Tests\Unit;

use App\Services\JsonDataComparator;
use PHPUnit\Framework\TestCase;

class JsonDataComparatorTest extends TestCase
{
    public function test_object_key_order_is_ignored_recursively(): void
    {
        $this->assertTrue(JsonDataComparator::same(
            ['source' => ['version' => '1.0.0', 'key' => 'manufacturer'], 'spacing' => [12, 16]],
            ['spacing' => [12, 16], 'source' => ['key' => 'manufacturer', 'version' => '1.0.0']],
        ));
        $this->assertTrue(JsonDataComparator::same(['ratio' => 1], ['ratio' => 1.0]));
    }

    public function test_rule_values_and_list_order_cannot_drift(): void
    {
        $this->assertFalse(JsonDataComparator::same(['spacing' => [12, 16]], ['spacing' => [16, 12]]));
        $this->assertFalse(JsonDataComparator::same(['spacing' => 12], ['spacing' => '12']));
        $this->assertFalse(JsonDataComparator::same(['spacing' => 12], ['spacing' => 16]));
        $this->assertFalse(JsonDataComparator::same(null, ['spacing' => 12]));
    }
}
