import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { ModelStatusProvider } from '@/lib/modelStatus';
import Home from '@/pages/Home';
import Dashboard from '@/pages/Dashboard';
import ImageDetection from '@/pages/ImageDetection';
import VideoDetection from '@/pages/VideoDetection';
import Results from '@/pages/Results';
import About from '@/pages/About';

export default function App() {
  return (
    <ModelStatusProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/detect/image" element={<ImageDetection />} />
              <Route path="/detect/video" element={<VideoDetection />} />
              <Route path="/results" element={<Results />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </ModelStatusProvider>
  );
}
