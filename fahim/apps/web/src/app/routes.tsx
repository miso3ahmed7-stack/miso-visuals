import { Button, Notice } from '@fahim/ui';
import { createBrowserRouter, Link } from 'react-router';
import { DesignPage } from '../features/design/DesignPage.tsx';
import { ExamPage } from '../features/exam/ExamPage.tsx';
import { HomePage } from '../features/home/HomePage.tsx';
import { LecturePage } from '../features/lecture/LecturePage.tsx';
import { StatusPage } from '../features/status/StatusPage.tsx';
import { UploadPage } from '../features/upload/UploadPage.tsx';
import { Shell } from './Shell.tsx';

const Missing = () => (
  <Notice title="الصفحة دي مش موجودة" action={<Button asChild><Link to="/">الرئيسية</Link></Button>}>
    ممكن الرابط اتغير أو اتكتب غلط.
  </Notice>
);
const Crashed = () => (
  <Notice tone="error" title="الصفحة دي وقفت" action={<Button onClick={() => location.reload()}>حمّلها تاني</Button>}>
    اللي حفظته موجود. لو المشكلة اتكررت، ابعت اسم الصفحة وآخر حاجة دوست عليها.
  </Notice>
);

export const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <Crashed />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'lectures/:id/:tab?', element: <LecturePage /> },
      { path: 'exam', element: <ExamPage /> },
      { path: 'upload', element: <UploadPage /> },
      { path: 'design', element: <DesignPage /> },
      { path: 'status', element: <StatusPage /> },
      { path: '*', element: <Missing /> },
    ],
  },
]);
