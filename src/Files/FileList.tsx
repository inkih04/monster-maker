import { useEffect, useRef } from 'react';
import './FileList.css';
import { getFileIcon } from '../common/utils/filesUtils';
import { useFileWatcher } from '../common/customHooks/useFileWatcher';
import DeleteConfirmation from '../common/components/delete/DeleteConfirmation';
import SaveConfirmation from '../common/components/save/SaveConfirmation';
import { useFileActions } from './customHooks/useFileActions';
import { useFileRename } from './customHooks/useFileRename';
import { useFileEventListener } from './customHooks/useFileEventListener';
import { useFileCreate, CREATABLE_TYPE_TO_ICON } from './customHooks/useFileCreate';
import { useFolderStore } from '../common/globalStores/useFolderStore';

export default function FileList() {
	const { files, isLoading } = useFileWatcher();
	const focusedFilePath = useFolderStore((state) => state.focusedFilePath);
	const setFocusedFilePath = useFolderStore((state) => state.setFocusedFilePath);
	const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

	useEffect(() => {
		if (!focusedFilePath) return;
		const el = itemRefs.current.get(focusedFilePath);
		if (el) {
			el.focus();
			el.scrollIntoView?.({ block: 'nearest' });
		}
	}, [files, focusedFilePath]);

	const {
		showDeleteConfirm,
		showSaveConfirm,
		fileToDelete,
		setShowDeleteConfirm,
		setShowSaveConfirm,
		tryOpenFile,
		handleOpenFile,
		handleConfirmDelete,
		handleDeleteRequest,
	} = useFileActions();

	const {
		renamingFile,
		newFileName,
		setNewFileName,
		startRename,
		cancelRename,
		handleRenameKeyDown,
	} = useFileRename();

	const {
		creatingFileType,
		newFileName: newCreateName,
		setNewFileName: setNewCreateName,
		inputRef: createInputRef,
		cancelCreation,
		handleCreateKeyDown,
	} = useFileCreate();

	useFileEventListener({
		onRename: startRename,
		onOpen: tryOpenFile,
		onDelete: handleDeleteRequest,
	});

	const handleFileContextMenu = (
		e: React.MouseEvent,
		file: { name: string; path: string; type: string }
	) => {
		e.preventDefault();
		e.stopPropagation();

		window.api.showFileContextMenu({
			name: file.name,
			path: file.path,
			type: file.type,
		});
	};

	const handleDragStart = (
		e: React.DragEvent,
		file: { name: string; path: string; type: string }
	) => {
		e.dataTransfer.setData('application/file-item', JSON.stringify(file));
		e.dataTransfer.setData(`file-type/${file.type}`, '');
		e.dataTransfer.effectAllowed = 'copy';
	};

	if (isLoading) return null;

	return (
		<>
			<div
				className="files--container"
				onContextMenu={(e) => {
					e.preventDefault();
					window.api.showFileListContextMenu();
				}}
			>
				<div className="files--grid">
					{files.map((file, index) => (
						<div
							key={`${file.path}-${index}`}
							ref={(el) => {
								if (el) {
									itemRefs.current.set(file.path, el);
								} else {
									itemRefs.current.delete(file.path);
								}
							}}
							tabIndex={0}
							className={`files--item${focusedFilePath === file.path ? ' files--item-focused' : ''}`}
							draggable
							onClick={() => setFocusedFilePath(file.path)}
							onDragStart={(e) => handleDragStart(e, file)}
							onContextMenu={(e) => handleFileContextMenu(e, file)}
							onDoubleClick={() => {
								if (renamingFile) return;
								tryOpenFile(file);
							}}
						>
							<div className="files--icon">{getFileIcon(file.type)}</div>
							{renamingFile === file.path ? (
								<textarea
									className="files--name files--rename-input"
									value={newFileName}
									onChange={(e) => setNewFileName(e.target.value)}
									onKeyDown={(e) => handleRenameKeyDown(e, file)}
									onBlur={cancelRename}
									autoFocus
									rows={1}
								/>
							) : (
								<span className="files--name">{file.name}</span>
							)}
						</div>
					))}

					{creatingFileType && (
						<div className="files--item">
							<div className="files--icon">
								{getFileIcon(CREATABLE_TYPE_TO_ICON[creatingFileType])}
							</div>
							<textarea
								ref={createInputRef}
								className="files--name files--rename-input"
								value={newCreateName}
								onChange={(e) => setNewCreateName(e.target.value)}
								onKeyDown={handleCreateKeyDown}
								onBlur={cancelCreation}
								rows={1}
								spellCheck={false}
							/>
						</div>
					)}
				</div>
			</div>

			<DeleteConfirmation
				open={showDeleteConfirm}
				onOpenChange={setShowDeleteConfirm}
				itemName={fileToDelete?.name || ''}
				onConfirm={handleConfirmDelete}
			/>

			<SaveConfirmation
				open={showSaveConfirm}
				onOpenChange={setShowSaveConfirm}
				onConfirm={() => handleOpenFile()}
			/>
		</>
	);
}
