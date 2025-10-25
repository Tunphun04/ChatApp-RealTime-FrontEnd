import '../../../public/css/sidebar.css'
import { Link } from 'react-router-dom'
import handleLogout from '../logout'
export default function SideBar(){
    return(
        <div className="sidebar-container">
            <a href="/Profile"><img className='profile-icon' src="../../../assets/user-icon.webp" alt="user" /></a>
            <ul>
                <li><Link to="/home/chat">CHAT</Link></li>
                <li><Link to="/home/friends">FRIENDS</Link></li>
                <li><Link to="/home/notifications">NOTIFI</Link></li>
                <li><Link to="/home/setting">SETTING</Link></li>
                <li>
                    <button className="logout-btn" onClick={handleLogout}>LOGOUT</button>
                </li>
            </ul>
        </div>

    )
}