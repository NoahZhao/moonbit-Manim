///|
priv struct BezierGeometry {
  first : Double
  second : Double
  curve : @geometry.Cubic
  path : @geometry.Path
  measure : @geometry.PathMeasure
}

///|
// Keep one parameter set, rather than an unbounded cache of dragged positions.
let bezier_cache : Ref[BezierGeometry?] = { val: None, }

///|
fn bezier_geometry(first : Double, second : Double) -> BezierGeometry raise {
  if bezier_cache.val is Some(cached) &&
    cached.first == first &&
    cached.second == second {
    return cached
  }
  let curve : @geometry.Cubic = {
    p0: @math.Vec3::new(-4.0, 0.0),
    p1: @math.Vec3::new(-2.5, first),
    p2: @math.Vec3::new(2.5, second),
    p3: @math.Vec3::new(4.0, 0.0),
  }
  let path = @geometry.Path::new([@geometry.Contour::new([curve])])
  let result : BezierGeometry = {
    first,
    second,
    curve,
    path,
    measure: path.measure(),
  }
  bezier_cache.val = Some(result)
  result
}

///|
/// The browser supplies parameters; all geometry and SVG projection stay in MoonBit.
fn frame(
  mode : String,
  progress : Double,
  first : Double,
  second : Double,
  third : Double,
) -> String raise {
  if !@math.finite(progress) ||
    !@math.finite(first) ||
    !@math.finite(second) ||
    !@math.finite(third) {
    raise @errors.InvalidArgument("browser parameters must be finite")
  }
  let t = @math.clamp01(progress)
  if mode == "tangent" {
    return tangent_frame(t, first, second)
  }
  let store = @mobject.Store::new()
  let blue = @mobject.Color::rgb(0.49, 0.62, 1.0)
  let teal = @mobject.Color::rgb(0.36, 0.79, 0.74)
  let amber = @mobject.Color::rgb(0.93, 0.70, 0.46)
  let muted = @mobject.Color::rgb(0.42, 0.47, 0.57)
  let white = @mobject.Color::rgb(0.90, 0.93, 0.98)
  let plane = @coordinates.NumberPlane::new(
    x_min=-6.0,
    x_max=6.0,
    y_min=-4.0,
    y_max=4.0,
  )
  let add = (path, color, fill, opacity, width, transform) => {
    ignore(
      store.add({
        ..@mobject.ObjectState::shape(path, style={
          ..@mobject.Style::default(),
          stroke: color,
          fill: color,
          fill_opacity: fill,
          opacity,
          stroke_width: width,
        }),
        transform,
      }),
    )
  }
  let identity = @math.Affine2::identity()
  add(plane.grid(), muted, 0.0, 0.14, 1.0, identity)
  add(plane.axes(), muted, 0.0, 0.35, 1.0, identity)
  let values : Map[String, @json.Json] = Map([])
  match mode {
    "matrix" => {
      let target = @math.Affine2::rotation(third * 3.141592653589793 / 180.0).compose({
          ..identity,
          c: first,
          d: second,
        },
      )
      let matrix : @math.Affine2 = {
        a: 1.0 + (target.a - 1.0) * t,
        b: target.b * t,
        c: target.c * t,
        d: 1.0 + (target.d - 1.0) * t,
        tx: 0.0,
        ty: 0.0,
      }
      add(plane.grid(), blue, 0.0, 0.34, 1.1, matrix)
      let unit = @geometry.polygon([
        @math.Vec3::zero(),
        @math.Vec3::new(1.0, 0.0),
        @math.Vec3::new(1.0, 1.0),
        @math.Vec3::new(0.0, 1.0),
      ])
      add(unit, white, 0.03, 0.25, 1.5, identity)
      add(unit, blue, 0.20, 1.0, 2.5, matrix)
      add(
        @geometry.arrow(@math.Vec3::zero(), @math.Vec3::new(1.0, 0.0)),
        teal,
        0.0,
        1.0,
        3.5,
        matrix,
      )
      add(
        @geometry.arrow(@math.Vec3::zero(), @math.Vec3::new(0.0, 1.0)),
        amber,
        0.0,
        1.0,
        3.5,
        matrix,
      )
      values["determinant"] = @json.Json::number(
        matrix.a * matrix.d - matrix.b * matrix.c,
      )
      values["a"] = @json.Json::number(matrix.a)
      values["b"] = @json.Json::number(matrix.b)
      values["c"] = @json.Json::number(matrix.c)
      values["d"] = @json.Json::number(matrix.d)
    }
    "bezier" => {
      let geometry = bezier_geometry(first, second)
      let curve = geometry.curve
      let path = geometry.path
      let measure = geometry.measure
      let polygon = @geometry.Path::new([
        @geometry.Contour::new([
          @geometry.Cubic::line(curve.p0, curve.p1),
          @geometry.Cubic::line(curve.p1, curve.p2),
          @geometry.Cubic::line(curve.p2, curve.p3),
        ]),
      ])
      add(polygon, muted, 0.0, 0.55, 1.5, identity)
      add(path, white, 0.0, 0.18, 3.0, identity)
      add(measure.partial(0.0, t), teal, 0.0, 1.0, 4.0, identity)
      for point in [curve.p0, curve.p1, curve.p2, curve.p3] {
        add(
          @geometry.circle(0.065),
          blue,
          1.0,
          1.0,
          1.0,
          @math.Affine2::translation(point.x, point.y),
        )
      }
      if measure.point_at(t) is Some(point) {
        add(
          @geometry.circle(0.10),
          teal,
          1.0,
          1.0,
          1.0,
          @math.Affine2::translation(point.x, point.y),
        )
      }
      values["length"] = @json.Json::number(measure.length)
      values["drawn"] = @json.Json::number(measure.length * t)
    }
    "pythagoras" => {
      let tiling = @teaching.Pythagoras::new(first, second)
      let scale = 5.4 / tiling.side
      let placement = @math.Affine2::translation(-2.7, -2.7).compose(
        @math.Affine2::scaling(scale, scale),
      )
      let eased = @animation.Easing::Smooth.sample(t)
      add(
        @geometry.rectangle(tiling.side, tiling.side),
        white,
        0.0,
        0.6,
        1.5,
        @math.Affine2::scaling(scale, scale),
      )
      add(
        tiling.c_square,
        blue,
        0.18,
        (1.0 - eased) * (1.0 - eased),
        2.5,
        placement,
      )
      add(tiling.a_square, teal, 0.22, eased * eased, 2.5, placement)
      add(tiling.b_square, blue, 0.22, eased * eased, 2.5, placement)
      let colors = [amber, teal, amber, teal]
      for i in 0..<4 {
        let offset = tiling.offsets[i].scale(eased)
        add(
          tiling.triangles[i],
          colors[i],
          0.20,
          0.95,
          2.0,
          placement.compose(@math.Affine2::translation(offset.x, offset.y)),
        )
      }
      values["a2"] = @json.Json::number(first * first)
      values["b2"] = @json.Json::number(second * second)
      values["c2"] = @json.Json::number(tiling.c * tiling.c)
    }
    "lissajous" => {
      if first < 1.0 ||
        first > 6.0 ||
        first != first.floor() ||
        second < 1.0 ||
        second > 6.0 ||
        second != second.floor() ||
        third < -180.0 ||
        third > 180.0 {
        raise @errors.InvalidArgument("invalid oscillator frequency or phase")
      }
      let phase = third * 3.141592653589793 / 180.0
      let point = (u : Double) => {
        @math.Vec3::new(
          3.6 * @scalar.sin(first * u + phase),
          2.6 * @scalar.sin(second * u),
        )
      }
      let segments : Array[@geometry.Cubic] = []
      let visible : Array[@geometry.Cubic] = []
      let samples = 720
      let stop = t * samples.to_double()
      let mut previous = point(0.0)
      for i in 0..<samples {
        let next = point(
          (i + 1).to_double() / samples.to_double() * 6.283185307179586,
        )
        let segment = @geometry.Cubic::line(previous, next)
        segments.push(segment)
        if (i + 1).to_double() <= stop {
          visible.push(segment)
        } else if i.to_double() < stop {
          visible.push(segment.subsegment(0.0, stop - i.to_double()))
        }
        previous = next
      }
      add(
        @geometry.Path::new([@geometry.Contour::new(segments)]),
        blue,
        0.0,
        0.2,
        1.5,
        identity,
      )
      if !visible.is_empty() {
        add(
          @geometry.Path::new([@geometry.Contour::new(visible)]),
          teal,
          0.0,
          1.0,
          3.0,
          identity,
        )
      }
      let current = point(t * 6.283185307179586)
      add(
        @geometry.line(@math.Vec3::new(current.x, 0.0), current),
        amber,
        0.0,
        0.45,
        1.2,
        identity,
      )
      add(
        @geometry.line(@math.Vec3::new(0.0, current.y), current),
        blue,
        0.0,
        0.45,
        1.2,
        identity,
      )
      add(
        @geometry.circle(0.095),
        amber,
        1.0,
        1.0,
        1.5,
        @math.Affine2::translation(current.x, current.y),
      )
      values["x"] = @json.Json::number(current.x)
      values["y"] = @json.Json::number(current.y)
      values["frequency_x"] = @json.Json::number(first)
      values["frequency_y"] = @json.Json::number(second)
      values["phase"] = @json.Json::number(third)
      values["cycle"] = @json.Json::number(t)
    }
    "morph" => {
      let rotation = @math.Affine2::rotation(third)
      let morph = @geometry.PathMorph::new(
        @geometry.square(3.4),
        @geometry.circle(1.95),
      )
      add(@geometry.circle(2.8), muted, 0.0, 0.35, 1.0, identity)
      add(@geometry.circle(1.1), muted, 0.0, 0.26, 1.0, identity)
      add(morph.sample(t), blue, 0.12, 1.0, 2.0, rotation)
      add(
        morph.sample(1.0 - t),
        teal,
        0.06,
        0.9,
        1.8,
        @math.Affine2::rotation(-third).compose(
          @math.Affine2::scaling(0.65, 0.65),
        ),
      )
      for i in 0..<4 {
        let angle = third + i.to_double() * 1.5707963267948966
        let point = @math.Affine2::rotation(angle).apply(
          @math.Vec3::new(2.8, 0.0),
        )
        add(
          @geometry.circle(0.055),
          teal,
          1.0,
          1.0,
          1.0,
          @math.Affine2::translation(point.x, point.y),
        )
      }
      values["alpha"] = @json.Json::number(t)
      values["rotation"] = @json.Json::number(third * 180.0 / 3.141592653589793)
    }
    _ => raise @errors.InvalidArgument("unknown browser scene")
  }
  let camera = @render.Camera2D::new(
    pixel_width=960,
    pixel_height=600,
    frame_height=8.0,
    background=@mobject.Color::rgb(0.055, 0.071, 0.106),
  )
  let svg = @render.svg_frame(camera, {
    index: 0L,
    time: t,
    items: store.drawables(),
  })
  @json.Json::object({
    "svg": @json.Json::string(svg),
    "values": @json.Json::object(values),
  }).stringify()
}

///|
fn render(
  mode : String,
  progress : Double,
  first : Double,
  second : Double,
  third : Double,
) -> String {
  frame(mode, progress, first, second, third) catch {
    _ => "{\"error\":\"Invalid scene parameters\"}"
  }
}

///|
#cfg(target="js")
extern "js" fn install(
  callback : (String, Double, Double, Double, Double) -> String,
  describe : () -> String,
  lesson : (Double) -> String,
  describe_course : (String) -> String,
  render_course : (String, Double) -> String,
  explore_course : (String, String) -> String,
) -> Unit =
  #| (callback, describe, lesson, describeCourse, renderCourse, exploreCourse) => { globalThis.MoonManim = Object.freeze({ render: callback, describeLesson: describe, renderLesson: lesson, describeCourse, renderCourse, exploreCourse }); }

///|
#cfg(target="js")
fn main {
  install(
    render, describe_lesson, render_lesson, describe_course, render_course, explore_course,
  )
}

///|
#cfg(not(target="js"))
fn main {
  println(render("matrix", 1.0, 0.8, 1.2, 0.0))
}
