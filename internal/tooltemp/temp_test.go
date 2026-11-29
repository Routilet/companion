package tooltemp

import (
 "os"
 "path/filepath"
 "runtime"
 "strings"
 "testing"
)

func TestMkdirAndChildEnv(t *testing.T) {
 if runtime.GOOS == "windows" { t.Setenv("ROUTILET_TEMP", "") }
 dir, err := Mkdir("routilet-test-")
 if err != nil { t.Fatal(err) }
 defer os.RemoveAll(dir)
 if !filepath.IsAbs(dir) { t.Fatal(dir) }
 if runtime.GOOS == "windows" {
  if !ascii(dir) { t.Fatal(dir) }
  env := Env([]string{"temp=old", "TMP=old", "OTHER=1"}, dir)
  if len(env) != 3 || !strings.Contains(strings.Join(env, "\n"), "TEMP="+dir) || !strings.Contains(strings.Join(env, "\n"), "TMP="+dir) { t.Fatal(env) }
 }
}

func TestInvalidOverride(t *testing.T) {
 if runtime.GOOS != "windows" { t.Skip("Windows only") }
 t.Setenv("ROUTILET_TEMP", "relative")
 if dir, err := Mkdir("test-"); err == nil { os.RemoveAll(dir); t.Fatal("accepted relative override") }
}
