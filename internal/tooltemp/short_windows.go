package tooltemp

import (
 "syscall"
 "unsafe"
)

var getShortPath = syscall.NewLazyDLL("kernel32.dll").NewProc("GetShortPathNameW")

func shortPath(path string) string {
 p, err := syscall.UTF16PtrFromString(path)
 if err != nil { return "" }
 n, _, _ := getShortPath.Call(uintptr(unsafe.Pointer(p)), 0, 0)
 if n == 0 || n > 32768 { return "" }
 buf := make([]uint16, n)
 got, _, _ := getShortPath.Call(uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
 if got == 0 || got >= uintptr(len(buf)) { return "" }
 return syscall.UTF16ToString(buf)
}

func ansiPage()int{n,_,_:=syscall.NewLazyDLL("kernel32.dll").NewProc("GetACP").Call();return int(n)}
