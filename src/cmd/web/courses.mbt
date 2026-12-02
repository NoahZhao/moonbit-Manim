///|
#derive(@json.FromJson)
priv struct CourseParameter {
  key : String
  label : String
  initial : Double
  min : Double
  max : Double
  step : Double
  unit : String
}

///|
#derive(@json.FromJson)
priv struct CourseTarget {
  key : String
  value : Double
  easing : String
}

///|
#derive(@json.FromJson)
priv struct CourseChapter {
  title : String
  caption : String
  duration : Double
  targets : Array[CourseTarget]
}

///|
#derive(@json.FromJson)
priv struct CourseConfig {
  version : Int32
  id : String
  template : String
  title : String
  description : String
  parameters : Array[CourseParameter]
  chapters : Array[CourseChapter]
  worksheet : Array[String]
  teacherNotes : Array[String]
}

///|
priv struct ConfiguredCourse {
  config : CourseConfig
  lesson : @lesson.Lesson
}

///|
// Bound template inputs before they reach the existing mathematical scenes.
fn course_domains(template : String) -> Array[(String, Double, Double)] raise {
  match template {
    "tangent" => [("x", -3.0, 3.0), ("h", 0.0, 2.0)]
    "matrix" =>
      [
        ("shear", -1.5, 1.5),
        ("scale", -1.5, 2.0),
        ("angle", -90.0, 90.0),
        ("progress", 0.0, 1.0),
      ]
    "pythagoras" => [("a", 0.5, 4.0), ("b", 0.5, 4.0), ("progress", 0.0, 1.0)]
    _ => raise @errors.InvalidArgument("unknown course template")
  }
}

///|
fn compile_course(source : String) -> ConfiguredCourse raise {
  if source.length() > 262144 {
    raise @errors.InvalidArgument(
      "course configuration exceeds 256K characters",
    )
  }
  let config : CourseConfig = @json.from_json(@json.parse(source))
  if config.version != 1 ||
    config.id.is_empty() ||
    config.description.length() > 4000 ||
    config.title.is_empty() ||
    config.chapters.length() > 128 ||
    config.worksheet.length() > 32 ||
    config.teacherNotes.length() > 32 {
    raise @errors.InvalidArgument(
      "invalid course version, identity or content size",
    )
  }
  let domains = course_domains(config.template)
  if config.parameters.length() != domains.length() {
    raise @errors.InvalidArgument("template requires all declared parameters")
  }
  let parameters : Array[@lesson.Parameter] = []
  for (key, lower, upper) in domains {
    let matches = config.parameters.filter(p => p.key == key)
    if matches.length() != 1 {
      raise @errors.InvalidArgument(
        "missing or repeated template parameter: " + key,
      )
    }
    let p = matches[0]
    if p.min < lower ||
      p.max > upper ||
      p.label.is_empty() ||
      p.step > p.max - p.min {
      raise @errors.InvalidArgument("invalid template parameter bounds: " + key)
    }
    parameters.push({
      key: p.key,
      label: p.label,
      initial: p.initial,
      min: p.min,
      max: p.max,
      step: p.step,
      unit: p.unit,
    })
  }
  let chapters : Array[@lesson.Cue] = []
  for chapter in config.chapters {
    if chapter.title.is_empty() || chapter.targets.length() > domains.length() {
      raise @errors.InvalidArgument("invalid course chapter")
    }
    let targets : Array[@lesson.Target] = []
    for target in chapter.targets {
      let easing = match target.easing {
        "linear" => @animation.Easing::Linear
        "smooth" => @animation.Easing::Smooth
        _ => raise @errors.InvalidArgument("unknown course easing")
      }
      targets.push(@lesson.to(target.key, target.value, easing~))
    }
    chapters.push(
      @lesson.cue(chapter.title, chapter.caption, chapter.duration, targets~),
    )
  }
  let lesson = @lesson.Lesson::new(parameters, chapters)
  if lesson.duration > 3600.0 {
    raise @errors.InvalidArgument("course duration exceeds one hour")
  }
  { config, lesson, }
}

///|
let course_cache : Ref[(String, ConfiguredCourse)?] = { val: None, }

///|
fn configured_course(source : String) -> ConfiguredCourse raise {
  match course_cache.val {
    Some((cached, course)) if cached == source => course
    _ => {
      let course = compile_course(source)
      course_cache.val = Some((source, course))
      course
    }
  }
}

///|
pub fn describe_course(source : String) -> String {
  configured_course(source).lesson.describe().stringify() catch {
    _ =>
      "{\"error\":\"Invalid course configuration: check template, parameter bounds, chapters and targets\"}"
  }
}

///|
fn course_frame(
  course : ConfiguredCourse,
  sample : @lesson.Sample,
) -> String raise {
  let p = key => sample.get(key)
  let result = match course.config.template {
    "tangent" => frame("tangent", 0.0, p("x"), p("h"), 0.0)
    "matrix" =>
      frame("matrix", p("progress"), p("shear"), p("scale"), p("angle"))
    "pythagoras" => frame("pythagoras", p("progress"), p("a"), p("b"), 0.0)
    _ => raise @errors.InvalidArgument("unknown course template")
  }
  let rendered : CourseRenderedFrame = @json.from_json(@json.parse(result))
  let parameters : Map[String, @json.Json] = Map([])
  for (key, value) in sample.values {
    parameters[key] = @json.Json::number(value)
  }
  @json.Json::object({
    "time": @json.Json::number(sample.time),
    "progress": @json.Json::number(sample.progress),
    "chapter": @json.Json::number(sample.chapter.to_double()),
    "title": @json.Json::string(sample.title),
    "phase": @json.Json::string(sample.caption),
    "parameters": @json.Json::object(parameters),
    "svg": @json.Json::string(rendered.svg),
    "values": rendered.values,
  }).stringify()
}

///|
pub fn render_course(source : String, progress : Double) -> String {
  try {
    let course = configured_course(source)
    course_frame(course, course.lesson.sample_progress(progress))
  } catch {
    _ => "{\"error\":\"Invalid course configuration or progress\"}"
  }
}

///|
#derive(@json.FromJson)
priv struct CourseOverride {
  key : String
  value : Double
}

///|
#derive(@json.FromJson)
priv struct CourseOverrides {
  values : Array[CourseOverride]
}

///|
pub fn explore_course(source : String, overrides : String) -> String {
  try {
    let course = configured_course(source)
    let manual : CourseOverrides = @json.from_json(@json.parse(overrides))
    course_frame(
      course,
      course.lesson.explore(manual.values.map(v => (v.key, v.value))),
    )
  } catch {
    _ => "{\"error\":\"Invalid course configuration or manual parameters\"}"
  }
}

///|
#derive(@json.FromJson)
priv struct CourseRenderedFrame {
  svg : String
  values : @json.Json
}
