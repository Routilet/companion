package tooltemp

import (
 "bytes"
 "context"
 "encoding/json"
 "os"
 "os/exec"
 "path/filepath"
 "regexp"
 "runtime"
 "strconv"
 "strings"
 "time"
)

var safeVersion = regexp.MustCompile(`^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$`)
var toolVersionPattern = regexp.MustCompile(`(?i)(?:gcc|g\+\+|clang|gdb|lldb)[^\r\n]*?([0-9]+\.[0-9]+(?:\.[0-9]+){0,2})`)

// AboutSummary never includes paths, account identifiers, raw logs or source.
func AboutSummary(product,version string)string{
 lines:=[]string{product+": "+version,"OS: "+runtime.GOOS+" / "+runtime.GOARCH}
 if runtime.GOOS=="windows"{
  lines=append(lines,"Windows ACP: "+strconv.Itoa(ansiPage()))
  mode:="自动选择"
  if os.Getenv("ROUTILET_TEMP")!=""{mode="环境变量覆盖"}else if p,e:=LoadPreference();e!=nil{mode="配置异常"}else if p.Directory!=""{mode="手动选择"}
  lines=append(lines,"临时目录模式: "+mode)
 }
 root,e:=os.UserConfigDir()
 if e==nil{
  for _,entry:=range []struct{name,path string}{{"Routilet","manager"},{"Companion","apps/companion"},{"Observer","apps/observer"},{"Exam Kit","apps/c-exam-kit"},{"Accoding Adapter","apps/accoding-adapter"}}{
   if entry.name==product{continue}
   data,e:=os.ReadFile(filepath.Join(root,"Routilet",entry.path,"activation.json"))
   if e!=nil||len(data)>65536{continue}
   var record struct{Version string}
   if json.Unmarshal(data,&record)==nil&&safeVersion.MatchString(record.Version){lines=append(lines,entry.name+"（已安装）: "+record.Version)}
  }
 }
 return strings.Join(lines,"\n")
}
type versionBuffer struct{ bytes.Buffer }
func(b *versionBuffer)Write(p []byte)(int,error){
 n:=len(p)
 if left:=8192-b.Len();left>0{if len(p)>left{p=p[:left]};_,_=b.Buffer.Write(p)}
 return n,nil
}
func parseToolVersion(text string)string{
 m:=toolVersionPattern.FindStringSubmatch(text)
 if len(m)!=2{return "无法识别"}
 return m[1]
}
// Invoked only after the user explicitly asks to copy diagnostics.
func ToolVersion(name string)string{
 if name==""{return "未检测到"}
 p,e:=exec.LookPath(name);if e!=nil{return "未检测到"}
 ctx,cancel:=context.WithTimeout(context.Background(),2*time.Second);defer cancel()
 cmd:=exec.CommandContext(ctx,p,"--version");cmd.WaitDelay=time.Second;configureProbe(cmd)
 var b versionBuffer;cmd.Stdout=&b;cmd.Stderr=&b
 if e=cmd.Run();e!=nil{return "无法读取"}
 return parseToolVersion(b.String())
}
