package localrun

import "github.com/Routilet/companion/internal/tooltemp"

func DiagnosticCompilerVersions(c,cpp string)string{
 cc,_:=compilerFor(c,false);cxx,_:=compilerFor(cpp,true)
 return "C 编译器: "+tooltemp.ToolVersion(cc)+"\nC++ 编译器: "+tooltemp.ToolVersion(cxx)
}
