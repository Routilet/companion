package localrun
import "errors"
func OpenProject(project string)error{
 switch project{case "companion","companion/issues","c-exam-kit":return launchDefault("https://github.com/Routilet/"+project,true)}
 return errors.New("无效项目地址")
}
