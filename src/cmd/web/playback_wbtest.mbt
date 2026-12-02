///|
test "Bezier preparation reuses an immutable measure and invalidates both control points" {
  let first = bezier_geometry(2.6, -2.6)
  let reused = bezier_geometry(2.6, -2.6)
  @test.assert_eq(physical_equal(first, reused), true)
  let moved_first = bezier_geometry(-1.2, -2.6)
  @test.assert_eq(physical_equal(first, moved_first), false)
  let moved_second = bezier_geometry(-1.2, 1.2)
  @test.assert_eq(physical_equal(moved_first, moved_second), false)
  @test.assert_eq(moved_second.curve.p1.y, -1.2)
  @test.assert_eq(moved_second.curve.p2.y, 1.2)
  @test.assert_raise(() => bezier_geometry(1.0e308, -1.0e308))
  @test.assert_eq(
    physical_equal(moved_second, bezier_geometry(-1.2, 1.2)),
    true,
  )
  @test.assert_eq(first.curve.p1.y, 2.6)
}
