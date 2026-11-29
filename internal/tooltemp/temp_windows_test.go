package tooltemp

import (
 "context"
 "os"
 "os/exec"
 "path/filepath"
 "testing"
 "time"
 "unsafe"

 "golang.org/x/sys/windows"
)

func TestRejectSharedDirectory(t *testing.T){
 root:=filepath.Join(t.TempDir(),"shared")
 sd,err:=windows.SecurityDescriptorFromString("D:P(A;OICI;FA;;;WD)");if err!=nil{t.Fatal(err)}
 sa:=windows.SecurityAttributes{Length:uint32(unsafe.Sizeof(windows.SecurityAttributes{})),SecurityDescriptor:sd}
 p,err:=windows.UTF16PtrFromString(root);if err!=nil{t.Fatal(err)}
 if err=windows.CreateDirectory(p,&sa);err!=nil{t.Fatal(err)}
 if err=CheckDirectory(root);err==nil{t.Fatal("accepted directory controllable by Everyone")}
}

func TestUnicodeRootAndCompilerProbe(t *testing.T){
 gcc,err:=exec.LookPath("gcc");if err!=nil{t.Skip("GCC unavailable")}
 gcc,err=filepath.Abs(gcc);if err!=nil{t.Fatal(err)}
 base:=t.TempDir()
 unicodeRoot:=filepath.Join(base,"中文目录")
 if err=os.Mkdir(unicodeRoot,0700);err!=nil{t.Fatal(err)}
 if err=CheckDirectory(unicodeRoot);err!=nil{t.Fatal(err)}
 // Ensure tests never read the developer's actual preference.
 t.Setenv("APPDATA",base)
 t.Setenv("ROUTILET_TEMP","")
 t.Setenv("TMP",unicodeRoot)
 t.Setenv("TEMP",base)
 ctx,cancel:=context.WithTimeout(context.Background(),40*time.Second);defer cancel()
 dir,err:=MkdirForCompiler(ctx,"routilet-probe-",gcc,base,"c",nil)
 if err!=nil{t.Fatal(err)}
 defer os.RemoveAll(dir)
 entries,err:=os.ReadDir(dir);if err!=nil||len(entries)!=0{t.Fatalf("probe artifacts remain: %v %v",entries,err)}
}

func TestFailedProbeCleansDirectory(t *testing.T){
 root:=t.TempDir();t.Setenv("ROUTILET_TEMP",root)
 ctx,cancel:=context.WithTimeout(context.Background(),5*time.Second);defer cancel()
 dir,err:=MkdirForCompiler(ctx,"routilet-test-",filepath.Join(root,"missing-compiler.exe"),root,"c",nil)
 if err==nil{os.RemoveAll(dir);t.Fatal("missing compiler accepted")}
 entries,err:=os.ReadDir(root);if err!=nil||len(entries)!=0{t.Fatalf("failed probe left files: %v %v",entries,err)}
}
