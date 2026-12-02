///|
test "prepared arc lookup: 120 samples" (b : @bench.T) {
  let origin = @math.Vec3::zero()
  let path = @geometry.Path::new([
    @geometry.Contour::new([
      { p0: origin, p1: origin, p2: origin, p3: @math.Vec3::new(8.0, 0.0), },
    ]),
  ])
  let measure = path.measure()
  b.bench(fn() {
    for i in 1..<=120 {
      b.keep(try! measure.point_at(i.to_double() / 121.0))
    }
  })
}

///|
test "prepared curved reveal: 120 samples" (b : @bench.T) {
  let measure = @geometry.circle(2.0).measure()
  b.bench(fn() {
    for i in 1..<=120 {
      b.keep(try! measure.partial(0.0, i.to_double() / 121.0))
    }
  })
}
