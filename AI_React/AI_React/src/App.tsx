import WalletBar from "./components/WalletBar";
import StakePanel from "./components/StakePanel";
import Chat from "./components/Chat";

export default function App() {
    return (
        <div className="h-screen flex flex-col bg-gray-50">
            <WalletBar />
            <StakePanel />
            <Chat />
        </div>
    );
}
