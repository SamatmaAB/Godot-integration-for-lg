extends RefCounted

var name := "idle"
var age := 0.0
var remaining := 0.0
var length := 0.0


func enter(next: String, duration := 0.0) -> void:
	if name != next or duration > 0.0:
		age = 0
	name = next
	remaining = duration
	length = duration


func advance(delta: float) -> bool:
	age += delta
	remaining = maxf(0, remaining - delta)
	return remaining > 0
