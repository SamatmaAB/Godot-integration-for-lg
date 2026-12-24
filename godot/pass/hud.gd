extends Control

var info := {}
var font := ThemeDB.fallback_font
signal confirm


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and info.get("phase") != "play":
		confirm.emit()


func _text(line: String, x: float, y: float, pixels: int, color: Color, width := -1.0) -> void:
	var align := HORIZONTAL_ALIGNMENT_CENTER if width > 0 else HORIZONTAL_ALIGNMENT_LEFT
	draw_string(font, Vector2(x, y), line, align, width, pixels, color)


func _draw() -> void:
	if info.is_empty():
		return
	var unit := minf(size.x / 360.0, size.y / 320.0)
	draw_set_transform(Vector2(size.x * .5, 0), 0, Vector2.ONE * unit)
	var gold := Color("#f9cf85")
	var paper := Color("#fff5dc")
	var ink := Color("#0c1c24ec")
	var h := size.y / unit
	draw_rect(Rect2(-164, 14, 328, 54), ink)
	draw_rect(Rect2(-164, 14, 3, 54), gold)
	for i in 2:
		var y := 29 + i * 16
		var value: float = info.hp if i == 0 else info.energy
		draw_rect(Rect2(-147, y, 126, 7), Color("#37434a"))
		draw_rect(Rect2(-147, y, value * 1.26, 7), Color("#ee8162" if i == 0 else "#75ddc6"))
	_text("PASS   /   %03d" % info.score, 0, 36, 13, gold)
	_text(info.goal, 0, 54, 11, paper)
	if info.phase == "play":
		return
	var card: Array = {
		"menu": ["The Last Crossing", "Break the siege • Reach the eastern gate", "BEGIN"],
		"paused": ["Rest your blade", "The pass awaits", "RESUME"],
		"defeat": ["You fell", "Return to the shrine" if info.saved else "Return to the lookout", "RETRY"],
		"victory": ["The road is open", "The mountain is yours", "PLAY AGAIN"]
	}[info.phase]
	var y := h * .68 - 72
	draw_rect(Rect2(-164, y, 328, 144), ink)
	draw_rect(Rect2(-164, y, 328, 2), gold)
	_text("◆     S T O N E   P A S S     ◆", -160, y + 23, 10, gold, 320)
	_text(card[0], -160, y + 57, 26, paper, 320)
	_text(card[1], -160, y + 80, 13, paper, 320)
	draw_rect(Rect2(-86, y + 96, 172, 31), gold)
	_text(card[2] + "    /    ENTER", -86, y + 117, 12, ink, 172)
