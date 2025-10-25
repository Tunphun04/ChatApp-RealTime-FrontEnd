import { Route, Routes } from "react-router-dom"
import SideBar from "../components/Sidebar/sidebar"
import Friends from "../pages/Friends"
import Chat from "../pages/Chat"
export default function Home(){
    const users = [
       
        {/**user là friends với my_id-tức người đang đăng nhập lấy từ db */}
    ]
    return(
        <div className="home-container">
            <SideBar/>
            <div className="content-area">
                <Routes>
                    <Route path="/" element={<Chat users={users}/>}></Route>
                    <Route path="chat" element={<Chat users={users}/>}></Route>
                    <Route path="friends" element={<Friends/>}/>
                </Routes>
            </div>
        </div>
    )
}
