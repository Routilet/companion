package tooltemp

import (
 "context"
 "os"
 "os/exec"
 "path/filepath"
 "strings"
 "testing"
 "time"
 "unsafe"

 "golang.org/x/sys/windows"
)

func TestRejectSharedDirectory(t *testing.T){
 root:=filepath.Join(safeTestRoot(t),"shared")
 sd,err:=windows.SecurityDescriptorFromString("D:P(A;OICI;FA;;;WD)");if err!=nil{t.Fatal(err)}
 sa:=windows.SecurityAttributes{Length:uint32(unsafe.Sizeof(windows.SecurityAttributes{})),SecurityDescriptor:sd}
 p,err:=windows.UTF16PtrFromString(root);if err!=nil{t.Fatal(err)}
 if err=windows.CreateDirectory(p,&sa);err!=nil{t.Fatal(err)}
 if err=CheckDirectory(root);err==nil||!strings.Contains(err.Error(),"目录允许其他用户控制或删除内容"){t.Fatalf("expected rejection of permissive ACL, got %v",err)}
}

func TestUnicodeRootAndCompilerProbe(t *testing.T){
 gcc,err:=exec.LookPath("gcc");if err!=nil{t.Skip("GCC unavailable")}
 gcc,err=filepath.Abs(gcc);if err!=nil{t.Fatal(err)}
 base:=safeTestRoot(t)
 unicodeRoot:=filepath.Join(base,"中文目录")
 if err=os.Mkdir(unicodeRoot,0700);err!=nil{t.Fatal(err)}
 if err=CheckDirectory(unicodeRoot);err!=nil{t.Fatal(err)}
 // The fixture has a safe ASCII alternative when the compiler cannot
 // represent the Unicode root. Never use the developer's saved preferences.
 t.Setenv("TMP",unicodeRoot)
 t.Setenv("TEMP",base)
 ctx,cancel:=context.WithTimeout(context.Background(),40*time.Second);defer cancel()
 dir,err:=MkdirForCompiler(ctx,"routilet-probe-",gcc,base,"c",nil)
 if err!=nil{t.Fatal(err)}
 defer os.RemoveAll(dir)
 entries,err:=os.ReadDir(dir);if err!=nil||len(entries)!=0{t.Fatalf("probe artifacts remain: %v %v",entries,err)}
}

func TestFailedProbeCleansDirectory(t *testing.T){
 root:=safeTestRoot(t);t.Setenv("ROUTILET_TEMP",root)
 ctx,cancel:=context.WithTimeout(context.Background(),5*time.Second);defer cancel()
 dir,err:=MkdirForCompiler(ctx,"routilet-test-",filepath.Join(root,"missing-compiler.exe"),root,"c",nil)
 if err==nil{os.RemoveAll(dir);t.Fatal("missing compiler accepted")}
 if !strings.Contains(err.Error(),"编译探测失败"){t.Fatalf("probe never reached compiler: %v",err)}
 entries,err:=os.ReadDir(root);if err!=nil||len(entries)!=0{t.Fatalf("failed probe left files: %v %v",entries,err)}
}
