//go:build !windows

package tooltemp

func shortPath(path string) string { return path }

func ansiPage()int{return 0}
