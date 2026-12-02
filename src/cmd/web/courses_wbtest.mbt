///|
fn matrix_fixture() -> String {
  (
    #|{"version":1,"id":"matrix-class","template":"matrix","title":"矩阵怎样改变面积","description":"观察基向量、单位正方形与网格，探索剪切和面积变化。","parameters":[{"key":"shear","label":"水平剪切","initial":1,"min":-1.5,"max":1.5,"step":0.05,"unit":""},{"key":"scale","label":"纵向缩放","initial":1,"min":-1.5,"max":2,"step":0.05,"unit":""},{"key":"angle","label":"整体旋转","initial":0,"min":-90,"max":90,"step":1,"unit":"°"},{"key":"progress","label":"变换进度","initial":0,"min":0,"max":1,"step":0.01,"unit":""}],"chapters":[{"title":"原始坐标系","caption":"观察两根基向量与单位正方形。","duration":2,"targets":[]},{"title":"剪切变换","caption":"剪切怎样影响形状和面积？","duration":4,"targets":[{"key":"progress","value":1,"easing":"smooth"}]},{"title":"拉伸与旋转","caption":"比较旋转前后和拉伸前后的面积。","duration":4,"targets":[{"key":"scale","value":1.5,"easing":"smooth"},{"key":"angle","value":30,"easing":"smooth"}]}],"worksheet":["固定进度为 1，改变剪切，行列式是否变化？","比较纵向缩放 1、1.5、0、-1 时的面积和方向。"],"teacherNotes":["在完整变换处，旋转的行列式为 1，目标矩阵的行列式等于纵向缩放参数。","负行列式代表方向反转，面积缩放取其绝对值。"]}
  )
}

///|
test "configured courses preserve native chapter boundaries and independent seeks" {
  let course = compile_course(matrix_fixture())
  @test.assert_eq(course.lesson.duration, 10.0)
  @test.assert_eq(course.lesson.sample(2.0).chapter, 1)
  @test.assert_eq(course.lesson.sample(6.0).chapter, 2)
  @test.assert_eq(course.lesson.sample(10.0).get("scale"), 1.5)
  @test.assert_eq(course.lesson.sample(10.0).get("angle"), 30.0)
  @test.assert_eq(course.lesson.sample(0.0).get("progress"), 0.0)
}

///|
test "configured rendering and exploration cannot contaminate earlier samples" {
  let source = matrix_fixture()
  let before = render_course(source, 0.5)
  let rendered : CourseRenderedFrame = @json.from_json(@json.parse(before))
  @test.assert_eq(rendered.svg.is_empty(), false)
  ignore(render_course(source, 1.0))
  ignore(
    explore_course(source, "{\"values\":[{\"key\":\"shear\",\"value\":-1.0}]}"),
  )
  @test.assert_eq(render_course(source, 0.5), before)
  @test.assert_raise(() => compile_course("{}"))
  @test.assert_eq(render_course(source, 0.5), before)
}
