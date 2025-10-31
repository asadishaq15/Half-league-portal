import { createRoot } from 'react-dom/client'
import { useState, useEffect } from 'react'
import './styles.css'
import App from './App'

function Overlay() {
  const [time, setTime] = useState(new Date())
  
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  
  return (
    <div className="overlay">
      {/* Top left corner - Title and status */}
      <div className="panel top-left">
        <div className="title glitch" data-text="HALF LEAGUE PORTAL">HALF LEAGUE PORTAL</div>
        <div className="subtitle">TIME IS A SIMULATION WE ALL AGREE TO.”</div>
        <div className="status">
          <span className="status-dot"></span>
          <span>SYSTEM ACTIVE</span>
        </div>
        <a href="https://www.amazon.com/dp/B0FV5K87DS" target="_blank" rel="noope there is a saying in adventurener noreferrer" className="amazon-button">
          BUY ON AMAZON
        </a>
      </div>
      
      {/* Top right corner - Time and coordinates */}
      <div className="panel top-right">
        <div className="info-line">
          <span className="label">TIME</span>
          <span className="value">{time.toLocaleTimeString()}</span>
        </div>
        <div className="info-line">
          <span className="label">YEAR</span>
          <span className="value cyan">2045</span>
        </div>
        <div className="info-line">
          <span className="label">PORTAL</span>
          <span className="value magenta">NY ⟷ TK</span>
        </div>
      </div>
      
      {/* Bottom left corner - Team info */}
      <div className="panel bottom-left">
        <div className="team-info">
          <div className="team cyan-glow">
            <div className="team-label">TEAM A</div>
            <div className="team-location">NEW YORK</div>
            <div className="team-shapes">12 SHAPES DEPLOYED</div>
          </div>
          <div className="team magenta-glow">
            <div className="team-label">TEAM B</div>
            <div className="team-location">TOKYO</div>
            <div className="team-shapes">12 SHAPES DEPLOYED</div>
          </div>
        </div>
      </div>
      
      {/* Bottom right corner - Technical info */}
      <div className="panel bottom-right">
        <div className="tech-info">
          <div className="tech-line">
            <span className="dot cyan-bg"></span>
            <span>WHEN ALL ELSE FAILS, AI DECIDES</span>
          </div>
          <div className="tech-line">
            <span className="dot magenta-bg"></span>
            <span>PORTAL ACTIVE</span>
          </div>
          <div className="tech-line">
            <span className="dot cyan-bg"></span>
            <span>DRONE ARRAY CONNECTED</span>
          </div>
          <div className="tech-line">
            <span className="dot cyan-bg"></span>
            <span>2D IS DEAD!</span>
          </div>
        </div>
        <div className="copyright">© 2045 HALF LEAGUE</div>
      </div>
      
      {/* Center bottom - Instructions */}
      <div className="panel center-bottom">
        <div className="instructions">
          <span className="key">DRAG</span> Rotate
          <span className="separator">•</span>
          <span className="key">SCROLL</span> Zoom
          <span className="separator">•</span>
          <span className="key">RIGHT-CLICK</span> Pan
        </div>
      </div>
      
      {/* Decorative corner brackets */}
      <div className="corner-bracket top-left-bracket"></div>
      <div className="corner-bracket top-right-bracket"></div>
      <div className="corner-bracket bottom-left-bracket"></div>
      <div className="corner-bracket bottom-right-bracket"></div>
      
      {/* Scanline overlay */}
      <div className="scanline"></div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <>
    <App />
    <Overlay />
  </>
)

