///|
test "drawables: 1000 leaves under 100 ancestors" (b : @bench.T) {
  let store = @mobject.Store::new()
  let group : @mobject.ObjectState = {
    ..@mobject.ObjectState::group(),
    transform: @math.Affine2::translation(0.01, 0.01),
  }
  let root = store.add(group)
  let mut parent = root
  for _ in 0..<99 {
    let child = store.add(group)
    store.reparent(child, Some(parent))
    parent = child
  }
  let shape = @mobject.ObjectState::shape(@geometry.square(0.1))
  for _ in 0..<1000 {
    let id = store.add(shape)
    store.reparent(id, Some(parent))
  }
  let offset : Ref[Double] = { val: 0.0, }
  b.bench(fn() {
    // The root changes every frame, so the hierarchy must actually be resolved.
    offset.val = offset.val + 0.001
    try! store.set(root, {
      ..group,
      transform: @math.Affine2::translation(offset.val, 0.01),
    })
    b.keep(try! store.drawables())
  })
}
