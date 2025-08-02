# Project Baseline

A modern, production-ready baseline for building React applications with TypeScript, Vite, and shadcn/ui components.

## 🚀 Tech Stack

This baseline project is built with the following technologies:

- **React 18** - Modern React with hooks and concurrent features
- **TypeScript** - Type-safe JavaScript development
- **Vite** - Fast build tool and development server
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Beautiful, accessible component library
- **React Router DOM** - Client-side routing
- **React Hook Form** - Performant forms with validation
- **Zod** - TypeScript-first schema validation
- **TanStack Query** - Powerful data fetching and caching
- **Lucide React** - Beautiful, customizable icons
- **Next Themes** - Dark/light mode support

## 🛠️ Getting Started

### Prerequisites

- Node.js 18+ 
- npm, yarn, or bun

### Installation

```bash
# Clone the repository
git clone <your-repo-url>

# Navigate to the project directory
cd project-baseline

# Install dependencies
npm install

# Start the development server
npm run dev
```

The app will be available at `http://localhost:5173`

## 📁 Project Structure

```
src/
├── components/     # Reusable UI components
├── lib/           # Utility functions and configurations
├── pages/         # Page components
├── hooks/         # Custom React hooks
├── types/         # TypeScript type definitions
└── App.tsx        # Main application component
```

## 🎯 Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## 🎨 Customization

This baseline is designed to be easily customizable:

1. **Components**: Modify or extend shadcn/ui components in `src/components/`
2. **Styling**: Customize Tailwind CSS in `tailwind.config.ts`
3. **Routing**: Add new routes in `src/App.tsx`
4. **State Management**: Use TanStack Query for server state, React hooks for local state
5. **Forms**: Use React Hook Form with Zod validation

## 🚀 Deployment

This project can be deployed to any static hosting service:

- **Vercel**: Connect your GitHub repository
- **Netlify**: Drag and drop the `dist` folder
- **GitHub Pages**: Use GitHub Actions for automatic deployment
- **Firebase Hosting**: Use Firebase CLI

## 📝 License

This project is open source and available under the [MIT License](LICENSE).

---

**Happy coding! 🎉**
