// Package tooltemp implements Routilet's Windows compiler-artifact directory policy.
// Keep the policy and shared settings format identical in Companion, Observer and Routilet.
package tooltemp

import (
 "context"
 "encoding/json"
 "errors"
 "fmt"
 "os"
 "os/exec"
 "path/filepath"
 "runtime"
 "strings"
 "sync"
 "time"
)

type Preference struct { Directory string `json:"directory"` }
func preferencePath() (string,error) {
 root,err:=os.UserConfigDir();if err!=nil{return "",err}
 return filepath.Join(root,"Routilet","toolchain-temp.json"),nil
}
func LoadPreference() (Preference,error) {
 path,err:=preferencePath();if err!=nil{return Preference{},err}
 raw,err:=os.ReadFile(path);if errors.Is(err,os.ErrNotExist){return Preference{},nil};if err!=nil{return Preference{},err}
 var p Preference
 if len(raw)>32768||json.Unmarshal(raw,&p)!=nil|| (p.Directory!=""&&!filepath.IsAbs(p.Directory)){return Preference{},errors.New("临时目录设置无效，请在 Routilet 设置中恢复自动选择")}
 return p,nil
}

// Roots are ordered by compatibility preference, not by user-visible paths.
// The environment override is explicit; a bad override must not silently be ignored.
func roots() ([]string,error) {
 if override:=os.Getenv("ROUTILET_TEMP");override!=""{if !filepath.IsAbs(override){return nil,errors.New("ROUTILET_TEMP 必须是绝对目录")};return aliases([]string{override}),nil}
 p,err:=LoadPreference();if err!=nil{return nil,err}
 if p.Directory!=""{return aliases([]string{p.Directory}),nil}
 roots:=[]string{os.TempDir(),os.Getenv("TEMP"),os.Getenv("TMP")}
 if root:=os.Getenv("LOCALAPPDATA");filepath.IsAbs(root){roots=append(roots,filepath.Join(root,"Temp"))}
 if root:=systemFallback();root!=""{roots=append(roots,root)}
 return aliases(roots),nil
}
func aliases(roots []string) []string {
 var out []string
 seen:=map[string]bool{}
 add:=func(path string){if filepath.IsAbs(path){path=filepath.Clean(path);key:=strings.ToLower(path);if !seen[key]{seen[key]=true;out=append(out,path)}}}
 for _,root:=range roots {if !filepath.IsAbs(root){continue};add(root);if !ascii(root){if short:=shortPath(root);ascii(short){add(short)}}}
 return out
}
func ascii(s string)bool{return s!=""&&strings.IndexFunc(s,func(r rune)bool{return r>127})<0}
func failure(errs []error)error{return fmt.Errorf("工具链临时目录不可用。请在 Routilet 设置 → 工具链兼容性中选择当前用户可安全读写的目录（或设置 ROUTILET_TEMP）：%w",errors.Join(errs...))}

// CheckDirectory checks the selected root, without executing any compiler.
func CheckDirectory(root string)error {
 if !filepath.IsAbs(root){return errors.New("请选择绝对目录")}
 d,err:=privateMkdir(root,"routilet-check-");if err!=nil{return err}
 if err=os.WriteFile(filepath.Join(d,"check"),[]byte("ok"),0600);err!=nil{_ = os.RemoveAll(d);return err}
 return os.RemoveAll(d)
}
func Mkdir(prefix string)(string,error){
 if runtime.GOOS!="windows"{return os.MkdirTemp("",prefix)}
 candidates,err:=roots();if err!=nil{return "",failure([]error{err})}
 var errs []error
 // For non-compiler staging prefer ASCII paths, but keep Unicode usable.
 for _,wantASCII:=range []bool{true,false}{for _,root:=range candidates{
  if ascii(root)!=wantASCII{continue}
  d,e:=privateMkdir(root,prefix);if e==nil{return d,nil};errs=append(errs,fmt.Errorf("%s: %w",root,e))
 }}
 if len(errs)==0{errs=append(errs,errors.New("没有候选目录"))}
 return "",failure(errs)
}

var verified sync.Map

// MkdirForCompiler probes a fixed, trivial program rather than interpreting a
// user's compilation error as a path problem. A success is cached in this
// process by compiler file identity, working directory, language and root.
func MkdirForCompiler(ctx context.Context,prefix,compiler,cwd,language string,env []string)(string,error){
 if runtime.GOOS!="windows"{return Mkdir(prefix)}
 candidates,err:=roots();if err!=nil{return "",failure([]error{err})}
 var errs []error
 for _,root:=range candidates{
  if ctx.Err()!=nil{return "",ctx.Err()}
  d,e:=privateMkdir(root,prefix);if e!=nil{errs=append(errs,fmt.Errorf("%s: %w",root,e));continue}
  st,se:=os.Stat(compiler)
  key:=""
  if se==nil{key=fmt.Sprintf("%s\n%d\n%d\n%s\n%s\n%s",compiler,st.Size(),st.ModTime().UnixNano(),cwd,language,root)}
  if key!=""{if _,ok:=verified.Load(key);ok{return d,nil}}
  e=probe(ctx,compiler,cwd,language,d,env)
  if e==nil{if key!=""{verified.Store(key,true)};return d,nil}
  cleanup:=os.RemoveAll(d)
  errs=append(errs,fmt.Errorf("%s: %w",root,errors.Join(e,cleanup)))
 }
 if len(errs)==0{errs=append(errs,errors.New("没有候选目录"))}
 return "",failure(errs)
}
func probe(parent context.Context,compiler,cwd,language,dir string,env []string)error{
 ctx,cancel:=context.WithTimeout(parent,12*time.Second);defer cancel()
 src,exe:=filepath.Join(dir,"routilet-probe.c"),filepath.Join(dir,"routilet-probe.exe")
 if err:=os.WriteFile(src,[]byte("int main(void){return 0;}\n"),0600);err!=nil{return err}
 defer os.Remove(src);defer os.Remove(exe)
 if language!="c++"{language="c"}
 run:=func(path string,args ...string)error{
  cmd:=exec.CommandContext(ctx,path,args...);cmd.Dir=cwd;cmd.Env=Env(env,dir);cmd.WaitDelay=2*time.Second;configureProbe(cmd)
  if out,err:=cmd.CombinedOutput();err!=nil{if len(out)>4096{out=out[:4096]};return fmt.Errorf("%w: %s",err,strings.TrimSpace(string(out)))};return nil
 }
 if err:=run(compiler,"-x",language,src,"-o",exe);err!=nil{return fmt.Errorf("编译探测失败: %w",err)}
 if err:=run(exe);err!=nil{return fmt.Errorf("程序启动探测失败: %w",err)}
 return nil
}

// Env changes only the child process environment.
func Env(env []string,dir string)[]string{
 if runtime.GOOS!="windows"{return env}
 if env==nil{env=os.Environ()}
 out:=make([]string,0,len(env)+2)
 for _,kv:=range env{key,_,_:=strings.Cut(kv,"=");if strings.EqualFold(key,"TEMP")||strings.EqualFold(key,"TMP"){continue};out=append(out,kv)}
 return append(out,"TEMP="+dir,"TMP="+dir)
}
