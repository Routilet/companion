// Package tooltemp isolates native compiler artifacts from non-ASCII Windows TEMP paths.
package tooltemp

import (
 "errors"
 "fmt"
 "os"
 "path/filepath"
 "runtime"
 "strings"
)

// Mkdir creates an operation-owned directory. On Windows prefer a usable ASCII
// alias of a user-controlled temporary root; never silently use a shared public folder.
func Mkdir(prefix string) (string, error) {
 if runtime.GOOS != "windows" { return os.MkdirTemp("", prefix) }
 roots := []string{os.TempDir(), os.Getenv("TEMP"), os.Getenv("TMP")}
 if root := os.Getenv("LOCALAPPDATA"); filepath.IsAbs(root) { roots = append(roots, filepath.Join(root, "Temp")) }
 if override := os.Getenv("ROUTILET_TEMP"); override != "" { roots = []string{override} }
 var failures []error
 for _, root := range roots {
  if !filepath.IsAbs(root) { continue }
  root = filepath.Clean(root)
  if !ascii(root) { root = shortPath(root) }
  if root == "" || !ascii(root) { continue }
  dir, err := os.MkdirTemp(root, prefix)
  if err == nil { return dir, nil }
  failures = append(failures, err)
 }
 msg := errors.New("无法创建纯 ASCII 路径的工具链临时目录。请将 ROUTILET_TEMP 设置为当前用户可写的纯英文绝对目录（需预先创建），然后重启应用")
 return "", fmt.Errorf("%w", errors.Join(append([]error{msg}, failures...)...))
}

func ascii(s string) bool { return strings.IndexFunc(s, func(r rune) bool { return r > 127 }) < 0 }

// Env sets TEMP and TMP only for this child process, not the user's environment.
func Env(env []string, dir string) []string {
 if runtime.GOOS != "windows" { return env }
 if env == nil { env = os.Environ() }
 out := make([]string, 0, len(env)+2)
 for _, kv := range env {
  key, _, _ := strings.Cut(kv, "=")
  if strings.EqualFold(key, "TEMP") || strings.EqualFold(key, "TMP") { continue }
  out = append(out, kv)
 }
 return append(out, "TEMP="+dir, "TMP="+dir)
}
